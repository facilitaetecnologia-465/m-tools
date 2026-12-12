import test from 'node:test';
import assert from 'node:assert/strict';
import { operatorQueue, nextPendingOperation } from '../src/utils/operatorView.ts';

const op=(id,status='Pendente',machineId='m1',operatorId='u1',sequence=1)=>({id,status,machineId,operatorId,sequence});
const state={workOrders:[{id:'os',status:'Em produção',dueDate:'2026-12-20',parts:[{id:'p',operations:[op('pending'),op('running','Em execução'),op('paused','Pausada'),op('done','Concluída'),op('free','Pendente','',''),op('other','Pendente','m2','u2')]}]},{id:'closed',status:'Concluída',dueDate:'2026-12-01',parts:[{operations:[op('closed-op')]}]},{id:'cancelled',status:'Cancelada',dueDate:'2026-12-01',parts:[{operations:[op('cancelled-op')]}]}]};

test('a fila prioriza execução e pausa e omite itens encerrados',()=>{
  const queue=operatorQueue(state,'','u1',false);
  assert.deepEqual(queue.slice(0,2).map(r=>r.operation.id),['running','paused']);
  assert.ok(!queue.some(r=>['done','closed-op','cancelled-op'].includes(r.operation.id)));
});
test('operações não atribuídas continuam acessíveis por máquina e colaborador',()=>{
  assert.ok(operatorQueue(state,'m1','u1',true).some(r=>r.operation.id==='free'));
  assert.ok(!operatorQueue(state,'m1','u1',true).some(r=>r.operation.id==='other'));
  assert.ok(operatorQueue(state,'','u2',true).some(r=>r.operation.id==='other'));
});
test('próxima etapa usa sequência e não oferece a atual ou uma concluída',()=>{
  assert.equal(nextPendingOperation([op('done','Concluída','m1','u1',1),op('current','Concluída','m1','u1',2),op('later','Pendente','m1','u1',5),op('next','Pendente','m1','u1',3)],'current').id,'next');
  assert.equal(nextPendingOperation([op('only','Concluída')],'only'),undefined);
});
