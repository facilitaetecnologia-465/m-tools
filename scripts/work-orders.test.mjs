import test from 'node:test';
import assert from 'node:assert/strict';
import { appendProductionOperation, productionQrRoute, recalculateWorkOrderStatuses } from '../src/utils/workOrderRouting.ts';
import { printUnits, productionUnitUrl, workOrderSheets, splitInstructions, buildProductionDocument } from '../src/components/print/workOrderPrintLayout.ts';
import { localCalendarDate } from '../src/utils/calendarDate.ts';

const operation = { id:'op1', operationTypeId:'type1', machineId:'m1', operatorId:'u1', sequence:1, estimatedMinutes:0, status:'Concluída' };
const piece = { id:'p1', code:'PC-01', name:'Peça', quantity:2, operatorId:'', dueDate:'2026-12-20', status:'Pendente', operations:[operation], drawing:{ id:'drawing1', name:'Desenho.pdf' } };
const order = { id:'os1', number:'OS-0001', clientId:'c1', toolName:'Projeto', openedAt:'2026-12-09', dueDate:'2026-12-20', priority:'Normal', status:'Em produção', description:'Aço temperado', parts:[piece], attachments:[] };
const state = { workOrders:[order], operationTypes:[{id:'type1',name:'Furação'}], machines:[{id:'m1',status:'Disponível',code:'CNC-01'}], operators:[{id:'u1',status:'Ativo',name:'Ana'}], clients:[{id:'c1',name:'Cliente'}] };

test('a data da OS acompanha o calendário local, inclusive à noite', () => {
  assert.equal(localCalendarDate(new Date(2026,11,9,23,59)),'2026-12-09');
});

test('roteiro aberto não encerra a OS ao concluir a última etapa conhecida', () => {
  assert.equal(recalculateWorkOrderStatuses({...order,routingOpen:true}).status,'Em produção');
  assert.equal(recalculateWorkOrderStatuses({...order,routingOpen:false}).status,'Concluída');
});
test('peça sem operações impede conclusão automática das outras peças', () => {
  const result = recalculateWorkOrderStatuses({...order,parts:[piece,{...piece,id:'p2',operations:[]}]});
  assert.notEqual(result.status,'Concluída');
  assert.equal(result.parts[1].status,'Pendente');
});
test('acrescenta etapa após a maior sequência e preserva roteiro/histórico', () => {
  const input = { operationTypeId:'type1',machineId:'m1',operatorId:'u1',estimatedMinutes:0,notes:'Ajuste adicional' };
  const result = appendProductionOperation({...state,workOrders:[{...order,parts:[{...piece,operations:[{...operation,sequence:7}]}]}]},'os1','p1',input,'new','2026-12-09T10:00:00Z');
  assert.equal(result.operation.sequence,8);
  assert.equal(result.operation.status,'Pendente');
  assert.equal(result.operation.createdByOperatorId,'u1');
  assert.equal(result.updated.routingOpen,true);
  assert.equal(result.updated.parts[0].operations.length,2);
  assert.equal(order.parts[0].operations.length,1);
});
test('rejeita recurso inválido e alteração de OS encerrada', () => {
  const input = { operationTypeId:'type1',machineId:'m1',operatorId:'u1',estimatedMinutes:0 };
  assert.throws(() => appendProductionOperation(state,'os1','p1',{...input,machineId:'inexistente'},'id','now'),/máquina/);
  assert.throws(() => appendProductionOperation({...state,workOrders:[{...order,status:'Concluída'}]},'os1','p1',input,'id','now'),/Reabra/);
});
test('QR da etapa abre a operação e QR da peça abre apenas a peça', () => {
  const partUnits = printUnits(order,'parts',['p1']);
  const opUnits = printUnits(order,'operations',['p1/op1']);
  assert.equal(productionUnitUrl(order,partUnits[0],'http://local','parts'),'http://local/colaborador/ordens/os1/p1');
  assert.equal(productionUnitUrl(order,opUnits[0],'http://local','operations'),'http://local/colaborador/executar/os1/p1/op1');
  assert.equal(printUnits(order,'operations',[]).length,0);
  assert.equal(productionQrRoute(productionUnitUrl(order,opUnits[0],'http://local','operations'),[order]),'/colaborador/executar/os1/p1/op1');
  assert.equal(productionQrRoute('https://qualquer-site/colaborador/executar/os1/p1/errada',[order]),null);
  assert.equal(productionQrRoute('https://qualquer-site/colaborador/ordens/os1/p2',[order]),null);
});
test('desenho compartilhado continua presente na ficha de cada peça', () => {
  const os = {...order,parts:[piece,{...piece,id:'p2',code:'PC-02'}]};
  const drawing = {attachmentId:'drawing1',pageNumber:1,totalPages:1,fileName:'Desenho.pdf',dataUrl:'data:image/png;base64,abc'};
  const sheets = workOrderSheets(os,printUnits(os,'parts',['p1','p2']),{drawing1:[drawing]},true);
  assert.equal(sheets.length,2);
  assert.equal(sheets[0].drawing,sheets[1].drawing);
  const html = buildProductionDocument(os,sheets,state,{},'http://local');
  assert.equal((html.match(/<header /g)||[]).length,2);
  assert.equal((html.match(/Desenho Peça/g)||[]).length,2);
});
test('desenho geral não é atribuído silenciosamente a uma peça sem desenho', () => {
  const os = {...order,parts:[{...piece,drawing:undefined}],attachments:[{id:'general'}]};
  const sheets = workOrderSheets(os,printUnits(os,'parts',['p1']),{general:[{dataUrl:'wrong'}]},true);
  assert.equal(sheets[0].drawing,undefined);
});
test('instruções extensas e roteiro longo geram continuação sem perder conteúdo', () => {
  const instructions = Array.from({length:60},(_,i)=>`Instrução técnica ${i}`).join('\n');
  const chunks = splitInstructions(instructions);
  for(let i=0;i<60;i++) assert.ok(chunks.join('\n').includes(`Instrução técnica ${i}`));
  const os = {...order,description:instructions,parts:[{...piece,operations:Array.from({length:8},(_,i)=>({...operation,id:`op${i}`,sequence:i+1}))}]};
  const sheets = workOrderSheets(os,printUnits(os,'parts',['p1']),{},false);
  assert.ok(sheets.length>1);
  assert.equal(sheets.flatMap(s=>s.operations).length,8);
  assert.ok(sheets.every(s=>s.operations.length<=3));
});
