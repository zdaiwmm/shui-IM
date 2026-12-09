export { SourceTransferError } from './cipher-transfer';
import { fromBase64Url, toBase64Url } from './base64';
import { cleanupCipherTransfers, createSourceCipherTransfer, readCipherTransfer, readCipherPart, runCipherTransfer, cancelCipherTransfer, discardCipherTransfer, type CipherTransfer } from './cipher-transfer';
import { withVaultMutation, commitLinkSourceResult, readPendingLinkDownload, listPendingLinkDownloads, savePendingLinkDownload, selectLocalLinkDownload, selectSharedLinkDownload, deletePendingLinkDownload, type LinkVideoBatch, type PendingLinkDownload, type SavedLinkVideo, type VaultSession } from './vault';
import type { LinkClip } from './link-video';

function sourceUrl(value:string):boolean {
  try {const url=new URL(value);return url.origin==='https://video.twimg.com'&&!url.username&&!url.password&&url.pathname.endsWith('.mp4');} catch{return false;}
}
function ownsSourceTask(session: VaultSession, id: string, task: CipherTransfer): boolean {
  return task.direction === 'source' && task.blobId === id && task.roomId === session.vault.roomId
    && task.deviceId === session.vault.identity.publicBundle.deviceId;
}

export async function launchLinkSourceDownload(plan:PendingLinkDownload,signal:AbortSignal):Promise<void> {
  const task=await readCipherTransfer(plan.taskId);if(!task||task.state==='done')return;
  signal.throwIfAborted();
  await runCipherTransfer(task,signal,undefined,{url:plan.clip.url,keyBytes:fromBase64Url(plan.key),ivPrefix:fromBase64Url(plan.ivPrefix)});
}
type PreparedLinkDownload = PendingLinkDownload & {revokedSendId?: string};

export function prepareLinkSourceDownload(session: VaultSession, clip: LinkClip, id: string, share: boolean,
  signal: AbortSignal, batch?: LinkVideoBatch): Promise<PreparedLinkDownload | undefined> {
  return sourcePlan(session, clip, id, share, signal, 'select', batch);
}

async function sourcePlan(session: VaultSession, clip: LinkClip, id: string, share: boolean, signal: AbortSignal,
  mode: 'select' | 'resume', batch?: LinkVideoBatch, expectedTaskId?: string, restart = false): Promise<PreparedLinkDownload | undefined> {
  await cleanupCipherTransfers();
  if (!sourceUrl(clip.url)) throw Error('Invalid video source');
  return withVaultMutation(session, async mutation => {
    signal.throwIfAborted();
    const candidates = (await listPendingLinkDownloads(session, signal)).filter(plan => plan.clip.key === clip.key);
    const existing = candidates.find(plan => plan.id === id) ?? candidates[0];
    // Older tabs could have committed separate owners for one source. An explicit choice retires those plans together.
    const duplicates = mode === 'select' ? candidates.filter(plan => plan.id !== existing?.id) : [];
    const duplicateIds = duplicates.map(plan => 'pending-source:' + plan.id);
    async function persist(plan: PendingLinkDownload): Promise<PreparedLinkDownload> {
      signal.throwIfAborted();
      for (const duplicate of duplicates) {
        const task = await readCipherTransfer(duplicate.taskId);
        if (task && ownsSourceTask(session, duplicate.id, task)) await cancelCipherTransfer(task.id);
      }
      if (mode === 'select' && !share) {
        const revokedSendId = await selectLocalLinkDownload(session, plan, signal, mutation, duplicateIds);
        return revokedSendId ? {...plan, revokedSendId} : plan;
      }
      if (mode === 'select') return selectSharedLinkDownload(session, plan, mutation, duplicateIds);
      await savePendingLinkDownload(session, plan, mutation);
      return plan;
    }
    if (mode === 'resume' && (!existing || existing.id !== id)) throw new DOMException('Download superseded', 'AbortError');
    if (expectedTaskId && existing?.taskId !== expectedTaskId) throw new DOMException('Download superseded', 'AbortError');
    if (existing) {
      const prior = await readCipherTransfer(existing.taskId);
      if (prior && !ownsSourceTask(session, existing.id, prior)) throw Error('Source scope mismatch');
      if (prior && !prior.expired) {
        if (prior.state === 'cancelled') throw new DOMException('Download cancelled', 'AbortError');
        if (!restart && (prior.state === 'done' || prior.expiresAt > Date.now())) {
          if (mode === 'resume') return existing;
          return persist({...existing, ...batch, share});
        }
      }
    }
    const sourceId = existing?.id ?? id;
    const task = await createSourceCipherTransfer(session.vault.roomId, session.vault.identity.publicBundle.deviceId, sourceId);
    const plan: PendingLinkDownload = {
      ...existing, ...batch, kind: 'link-source-v1', id: sourceId, taskId: task.id, clip,
      share: mode === 'resume' ? existing!.share : share, created: existing?.created ?? Date.now(),
      key: toBase64Url(crypto.getRandomValues(new Uint8Array(32))), ivPrefix: toBase64Url(crypto.getRandomValues(new Uint8Array(8))),
    };
    let prepared: PreparedLinkDownload;
    try {
      prepared = await persist(plan);
    } catch (error) {
      await discardCipherTransfer(task.id);
      throw error;
    }
    if (existing) await discardCipherTransfer(existing.taskId);
    return prepared;
  });
}

export async function downloadLinkSource(session:VaultSession,clip:LinkClip,id:string,share:boolean,signal:AbortSignal,
  progress:(bytes:number,total:number)=>void, onRestart?:(taskId:string)=>void, expectedTaskId?:string, onTask?:(taskId:string)=>void):Promise<{blob:Blob;taskId:string}|undefined> {
  if (!navigator.serviceWorker?.controller) return;
  let plan=await sourcePlan(session,clip,id,share,signal,'resume',undefined,expectedTaskId);if(!plan)return;
  onTask?.(plan.taskId);
  for(let attempt=0;attempt<2;attempt++){
    const task=await readCipherTransfer(plan.taskId);
    if(!task||task.state==='cancelled')throw new DOMException('Download cancelled','AbortError');
    if(!ownsSourceTask(session,id,task)||!sourceUrl(plan.clip.url))throw Error('Source scope mismatch');
    try{
      if(task.state==='restart')throw Error('SOURCE_RESTART_REQUIRED');
      if(task.state!=='done'){
        await runCipherTransfer(task,signal,undefined,{url:plan.clip.url,keyBytes:fromBase64Url(plan.key),ivPrefix:fromBase64Url(plan.ivPrefix)},progress);
      }
      const complete=await readCipherTransfer(plan.taskId);signal.throwIfAborted();
      if(!complete||complete.state!=='done'||complete.originalSize<=0||complete.originalSize>2*1024**3||complete.chunkCount!==Math.ceil(complete.originalSize/complete.chunkSize))throw Error('Incomplete source download');
      const key=await crypto.subtle.importKey('raw',fromBase64Url(plan.key),'AES-GCM',false,['decrypt']);
      const parts:Blob[]=[];
      for(let index=0;index<complete.chunkCount;index++){
        signal.throwIfAborted();const encrypted=await readCipherPart(plan.taskId,index);signal.throwIfAborted();
        const size=Math.min(complete.chunkSize,complete.originalSize-index*complete.chunkSize);
        if(!encrypted||encrypted.byteLength!==size+16)throw Error('Incomplete source chunk');
        const iv=new Uint8Array(12);iv.set(fromBase64Url(plan.ivPrefix));new DataView(iv.buffer).setUint32(8,index,false);
        const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(plan.taskId+':'+index)},key,encrypted);
        signal.throwIfAborted();parts.push(new Blob([plaintext]));
      }
      return {blob:new Blob(parts,{type:'video/mp4'}), taskId:plan.taskId};
    }catch(error){
      signal.throwIfAborted();
      if(!(error instanceof Error)||error.message!=='SOURCE_RESTART_REQUIRED'||attempt>0)throw error;
      // A source changed or declined Range. New task/key/nonce before reading
      // byte zero: never reuse an AES-GCM nonce with changed plaintext.
      plan=await sourcePlan(session,clip,id,share,signal,'resume',undefined,plan.taskId,true);
      if(!plan)throw Error('Background download unavailable');
      onTask?.(plan.taskId);
      onRestart?.(plan.taskId);
      progress(0,0);
    }
  }
}
export function finishLinkSourceDownload(session: VaultSession, id: string, signal: AbortSignal, taskId: string): Promise<void>;
export function finishLinkSourceDownload(session: VaultSession, id: string, signal: AbortSignal, taskId: string,
  savedId: string): Promise<SavedLinkVideo | undefined>;
export async function finishLinkSourceDownload(session: VaultSession, id: string, signal: AbortSignal, taskId: string,
  savedId?: string): Promise<SavedLinkVideo | void> {
  signal.throwIfAborted();
  if (!taskId) throw Error('Missing source generation');
  return withVaultMutation(session, async mutation => {
    const plan = await readPendingLinkDownload(session, id);
    if (!plan || plan.taskId !== taskId) return;
    const task = await readCipherTransfer(taskId);
    if (task && !ownsSourceTask(session, id, task)) throw Error('Source scope mismatch');
    signal.throwIfAborted();
    let result: SavedLinkVideo | undefined;
    if (savedId) result = await commitLinkSourceResult(session, plan, savedId, signal, mutation);
    else await deletePendingLinkDownload(session, id, taskId, mutation);
    if (task && task.state !== 'cancelled') await discardCipherTransfer(taskId);
    return result;
  });
}
export async function cancelLinkSourceDownload(session:VaultSession,id:string,signal:AbortSignal,expectedTaskId?:string):Promise<void> {
  await withVaultMutation(session, async mutation => {
    const plan=(await listPendingLinkDownloads(session,signal)).find(row=>row.id===id);
    if (plan && expectedTaskId && plan.taskId !== expectedTaskId) return;
    const taskId = plan?.taskId ?? expectedTaskId;
    if (!taskId) return;
    const task = await readCipherTransfer(taskId);
    if (task && !ownsSourceTask(session, id, task)) throw Error('Source scope mismatch');
    // Retire vault authorization first: worker tombstones eventually expire.
    if (plan) await deletePendingLinkDownload(session, id, taskId, mutation);
    if (task) await cancelCipherTransfer(taskId);
  });
}
