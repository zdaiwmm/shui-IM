import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingLinkDownload, VaultSession } from '../src/lib/vault';
import type { CipherTransfer } from '../src/lib/cipher-transfer';

const state = vi.hoisted(() => ({
  plans: new Map<string, PendingLinkDownload>(), tasks: new Map<string,CipherTransfer>(), lease: {}, active: false,
}));
vi.mock('../src/lib/vault', () => ({
  withVaultMutation: async (_session: unknown, action: (lease:object) => Promise<unknown>) => {
    expect(state.active).toBe(false);
    state.active = true;
    try { return await action(state.lease); } finally { state.active = false; }
  },
  listPendingLinkDownloads: async () => [...state.plans.values()],
  readPendingLinkDownload: async (_s:unknown, id:string) => state.plans.get(id),
  savePendingLinkDownload: async (_s:unknown, plan:PendingLinkDownload, lease:unknown) => {
    expect(state.active && lease === state.lease).toBe(true);
    state.plans.set(plan.id, structuredClone(plan));
  },
  selectSharedLinkDownload: async (_s:unknown,plan:PendingLinkDownload,lease:unknown) => {
    expect(state.active && lease === state.lease).toBe(true);
    state.plans.set(plan.id, structuredClone(plan));
    return plan;
  },
  selectLocalLinkDownload: async (_s:unknown,plan:PendingLinkDownload,_signal:unknown,lease:unknown) => {
    expect(state.active && lease === state.lease).toBe(true);
    state.plans.set(plan.id, structuredClone(plan));
  },
  deletePendingLinkDownload: async (_s:unknown,id:string,taskId:string,lease:unknown) => {
    expect(state.active && lease === state.lease).toBe(true);
    if (state.plans.get(id)?.taskId === taskId) state.plans.delete(id);
  },
}));
vi.mock('../src/lib/cipher-transfer', () => ({
  SourceTransferError: Error,
  cleanupCipherTransfers: async () => {},
  createSourceCipherTransfer: async (roomId:string, deviceId:string, blobId:string) => {
    const task = {id:crypto.randomUUID(),roomId,deviceId,blobId,direction:'source',state:'ready',expiresAt:Date.now()+3600_000} as CipherTransfer;
    state.tasks.set(task.id,task);
    return task;
  },
  discardCipherTransfer: async (id:string) => { state.tasks.delete(id); },
  readCipherTransfer: async (id:string) => state.tasks.get(id),
  cancelCipherTransfer: async (id:string) => { const task=state.tasks.get(id); if (task) task.state='cancelled'; },
}));
import { cancelLinkSourceDownload, downloadLinkSource, finishLinkSourceDownload, prepareLinkSourceDownload } from '../src/lib/link-source-transfer';

const session = {vault:{roomId:'room',identity:{publicBundle:{deviceId:'device'}}}} as VaultSession;
const clip = {key:'/video.mp4',name:'video.mp4',url:'https://video.twimg.com/video.mp4',duration:2};
const signal = new AbortController().signal;
const batch = {batchId:'batch',batchCreatedAt:100,orderIndex:3};

describe('source generation and user intent', () => {
  beforeEach(() => {
    state.plans.clear(); state.tasks.clear();
    vi.stubGlobal('navigator',{});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reconciles either explicit choice and batch order while preserving the source generation in an uncontrolled tab', async () => {
    const first = await prepareLinkSourceDownload(session,clip,'first',false,signal);
    const sharing = await prepareLinkSourceDownload(session,clip,'other',true,signal,batch);
    expect(sharing).toEqual({...first,...batch,share:true});
    expect(await prepareLinkSourceDownload(session,clip,'new',false,signal)).toEqual({...sharing,share:false});
    expect(state.tasks.size).toBe(1);
  });

  it('keeps the replacement plan and its key when an old completion arrives', async () => {
    const old = (await prepareLinkSourceDownload(session,clip,'owner',true,signal,batch))!;
    const orphan = {...state.tasks.get(old.taskId)!};
    state.tasks.get(old.taskId)!.expiresAt = 1;
    const next = (await prepareLinkSourceDownload(session,clip,'owner',false,signal))!;
    expect(next).toMatchObject({...batch, share:false});
    expect(next.key).not.toEqual(old.key);
    expect(next.taskId).not.toEqual(old.taskId);
    state.tasks.set(old.taskId,orphan); // A previous teardown was interrupted.
    await cancelLinkSourceDownload(session,old.id,signal,old.taskId);
    await finishLinkSourceDownload(session,old.id,signal,old.taskId);
    expect([...state.plans.values()]).toEqual([next]);
    expect(state.tasks.get(old.taskId)).toEqual(orphan);
    expect(state.tasks.has(next.taskId)).toBe(true);
    vi.stubGlobal('navigator',{serviceWorker:{controller:{}}});
    await expect(downloadLinkSource(session,clip,old.id,true,signal,()=>{},undefined,old.taskId))
      .rejects.toMatchObject({name:'AbortError'});
  });

  it('keeps an explicit cancellation terminal when stale work resumes or finishes', async () => {
    const plan = (await prepareLinkSourceDownload(session,clip,'id',true,signal))!;
    await cancelLinkSourceDownload(session,plan.id,signal);
    vi.stubGlobal('navigator',{serviceWorker:{controller:{}}});
    await expect(downloadLinkSource(session,clip,plan.id,true,signal,()=>{},undefined,plan.taskId))
      .rejects.toMatchObject({name:'AbortError'});
    await finishLinkSourceDownload(session,plan.id,signal,plan.taskId);
    expect(state.plans.size).toBe(0);
    expect(state.tasks.get(plan.taskId)?.state).toBe('cancelled');
  });
});
