import { validOwnRoomAccess } from '../src/lib/own-room-access';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { generateIdentity } from '../src/lib/crypto';
import { mergeOwnSpaceRecords, openOwnDirectory, sealOwnDirectory, openOwnEnvelope, sealOwnEnvelope, validOwnSpaceRecords, type OwnSpaceRecord } from '../src/lib/own-space-directory';
import { createOwnSpaceDirectory } from '../server/own-space-directory.mjs';
import type { Vault, RoomMember } from '../src/lib/types';

const entry = (revision = 1): OwnSpaceRecord => ({roomId:crypto.randomUUID(),name:'本人私密名称',revision,writer:crypto.randomUUID(),removed:false});
describe('own-device metadata directory', () => {
  it('merges offline edits and retained removals deterministically', () => {
    const before = entry(), removed = {...before,revision:2,removed:true}, concurrent = {...before,writer:crypto.randomUUID(),name:'另一名称'};
    expect(mergeOwnSpaceRecords([removed],[before])).toEqual([removed]);
    expect(mergeOwnSpaceRecords([before],[concurrent])).toEqual(mergeOwnSpaceRecords([concurrent],[before]));
    expect(() => mergeOwnSpaceRecords([before],[{...before,name:'同版本不同内容'}])).toThrow('版本冲突');
  });
  it('rejects hidden capability/content fields and oversized metadata', () => {
    expect(validOwnSpaceRecords([{...entry(),accessToken:'secret'}])).toBe(false);
    expect(validOwnSpaceRecords([{...entry(),preview:'聊天正文'}])).toBe(false);
    expect(validOwnSpaceRecords([{...entry(),name:'x'.repeat(41)}])).toBe(false);
    expect(validOwnSpaceRecords(Array.from({length:257},()=>entry()))).toBe(false);
  });
  it('authenticates owner, room, recipient, revision and encrypted contents with real device keys', async () => {
    const [a,b,c] = await Promise.all([generateIdentity(),generateIdentity(),generateIdentity()]);
    const members = [a,b,c].map((identity,index)=>({...identity.publicBundle,role:index===2?'joiner':'creator',status:'active',joinProof:null})) as RoomMember[];
    const vault = {roomId:crypto.randomUUID(),role:'creator',identity:a,members} as Vault;
    const receiver = {...vault,identity:b}, peer = {...vault,role:'joiner',identity:c} as Vault;
    const records = [entry()], envelope = await sealOwnDirectory(vault,members[1]!,records,1);
    expect(JSON.stringify(envelope)).not.toContain(records[0]!.name);
    expect(await openOwnDirectory(receiver,envelope)).toEqual(records);
    await expect(openOwnDirectory(peer,envelope)).rejects.toThrow();
    for (const altered of [{...envelope,roomId:crypto.randomUUID()},{...envelope,revision:2},{...envelope,recipientId:c.publicBundle.deviceId},{...envelope,ciphertext:'A'.repeat(envelope.ciphertext.length)}]) await expect(openOwnDirectory(receiver,altered)).rejects.toThrow();
    await expect(sealOwnDirectory(vault,members[2]!,records,1)).rejects.toThrow();
    await expect(openOwnDirectory({...receiver,members:members.map(m=>m.deviceId===a.publicBundle.deviceId?{...m,status:'revoked'}:m)},envelope)).rejects.toThrow();
  });
  it.each([false,true])('validates the v1 signature and current device authorization before storing (admission=%s)', async admission => {
    const db = new DatabaseSync(':memory:');
    try {
      db.exec('CREATE TABLE rooms(room_id TEXT PRIMARY KEY); CREATE TABLE members(room_id TEXT,device_id TEXT,status TEXT)');
      const roomId = crypto.randomUUID();
      db.prepare('INSERT INTO rooms VALUES(?)').run(roomId);
      const identities = await Promise.all([generateIdentity(),generateIdentity(),generateIdentity()]);
      const members = identities.map((identity,index) => ({...identity.publicBundle, role:index === 2 ? 'joiner' : 'creator', status:'active', joinProof:null})) as RoomMember[];
      for (const m of members) db.prepare('INSERT INTO members VALUES(?,?,?)').run(roomId,m.deviceId,m.status);
      const [sender, recipient, peer] = members;
      const vault = {roomId,role:'creator',identity:identities[0],members} as Vault;
      const byId = (_room:string,id:string) => members.find(m=>m.deviceId===id);
      const options = {getMember:byId, authenticatedDevice:byId};
      const box = createOwnSpaceDirectory(db,{...options,admission});
      const separate = createOwnSpaceDirectory(db,{...options,admission:!admission});
      const purpose = admission ? 'quiet-room-own-admission-v1' : 'quiet-room-own-directory-v1';
      const envelope = await sealOwnEnvelope(vault,recipient!,[entry()],2,purpose);
      const older = await sealOwnEnvelope(vault,recipient!,[entry()],1,purpose);
      for (let i=0;i<2;i++) await expect(box.save(roomId,sender!.deviceId,envelope)).resolves.toEqual({revision:2});
      expect(box.read(roomId,recipient!.deviceId).incoming).toEqual([envelope]);
      expect(box.read(roomId,peer!.deviceId).incoming).toEqual([]);
      expect(separate.read(roomId,recipient!.deviceId).incoming).toEqual([]);
      await expect(separate.save(roomId,sender!.deviceId,envelope)).rejects.toThrow('INVALID_DIRECTORY');
      await expect(box.save(roomId,sender!.deviceId,{...envelope,revision:3})).rejects.toThrow('INVALID_DIRECTORY');
      await expect(box.save(roomId,sender!.deviceId,older)).rejects.toThrow('DIRECTORY_CONFLICT');
      await expect(box.save(roomId,sender!.deviceId,{...envelope,recipientId:peer!.deviceId})).rejects.toThrow('UNAUTHORIZED');
      await expect(box.save(roomId,recipient!.deviceId,envelope)).rejects.toThrow();
      const next = await sealOwnEnvelope(vault,recipient!,[entry()],3,purpose);
      for (const revoked of [sender!, recipient!]) {
        const pending = box.save(roomId,sender!.deviceId,next);
        revoked.status='revoked';
        await expect(pending).rejects.toThrow('UNAUTHORIZED');
        expect(()=>box.read(roomId,revoked.deviceId)).toThrow('UNAUTHORIZED');
        revoked.status='active';
      }
      expect(box.read(roomId,recipient!.deviceId).incoming).toEqual([envelope]);
    } finally { db.close(); }
  });

});


describe('own-device room admission isolation', () => {
  it('authenticates a separate purpose and cannot carry a directory envelope as approval',async()=>{
    const [a,b,c]=await Promise.all([generateIdentity(),generateIdentity(),generateIdentity()]);
    const members=[a,b,c].map((identity,i)=>({...identity.publicBundle,role:i===2?'joiner':'creator',status:'active',joinProof:null})) as RoomMember[];
    const vault={roomId:crypto.randomUUID(),role:'creator',identity:a,members} as Vault;
    const receiver={...vault,identity:b};
    const message={id:crypto.randomUUID(),roomId:crypto.randomUUID(),carrierRoomId:vault.roomId,requesterId:a.publicBundle.deviceId,authorizerId:b.publicBundle.deviceId,deviceName:'本人的电脑',expiresAt:new Date(Date.now()+600000).toISOString(),status:'requested'};
    expect(validOwnRoomAccess(message)).toBe(true);
    expect(validOwnRoomAccess({...message,status:'approved'})).toBe(false);
    expect(validOwnRoomAccess({...message,requesterId:message.authorizerId})).toBe(false);
    expect(validOwnRoomAccess({...message,accessToken:'not allowed'})).toBe(false);
    const mail=await sealOwnEnvelope(vault,members[1]!,[message],1,'quiet-room-own-admission-v1');
    expect(await openOwnEnvelope(receiver,mail,'quiet-room-own-admission-v1')).toEqual([message]);
    await expect(openOwnDirectory(receiver,mail)).rejects.toThrow();
    await expect(openOwnEnvelope({...receiver,identity:c},mail,'quiet-room-own-admission-v1')).rejects.toThrow();
    await expect(openOwnEnvelope(receiver,{...mail,roomId:crypto.randomUUID()},'quiet-room-own-admission-v1')).rejects.toThrow();
    await expect(openOwnEnvelope(receiver,{...mail,ciphertext:mail.ciphertext.slice(0,-4)+'AAAA'},'quiet-room-own-admission-v1')).rejects.toThrow();
  });

});
