import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFinancialAnalytics } from '../src/components/financial/financialAnalytics.ts';

const entry=(id,type,amount,status,date='2026-12-01',osId='os1',category=type==='Entrada'?'Venda de serviços':'Matéria-prima')=>({id,type,amount,status,date,dueDate:date,osId,category,description:id});
const fixture=()=>({clients:[{id:'c1',name:'Cliente A'}],operators:[{id:'op1',hourlyRate:100}],defaultHourlyRate:80,
  workOrders:[{id:'os1',number:'OS-1',clientId:'c1',openedAt:'2026-10-01',estimatedRevenue:1000}],
  timeLogs:[{osId:'os1',operatorId:'op1',startedAt:'2026-12-01T10:00:00Z',productiveIntervals:[{start:'2026-12-01T10:00:00Z',end:'2026-12-01T12:00:00Z'}]}],
  financialEntries:[entry('received','Entrada',400,'Pago'),entry('pending','Entrada',600,'Pendente'),entry('material','Saída',150,'Pago','2026-10-01'),entry('due','Saída',50,'Pendente'),entry('overhead','Saída',90,'Pago','2026-12-01',undefined,'Energia elétrica')]});
const month=d=>d.startsWith('2026-12');
test('caixa considera somente pagos; compromissos não são receita recebida',()=>{
  const s=fixture();s.financialEntries.at(-1).osId=undefined;
  const d=buildFinancialAnalytics(s,month,'2026-12-09');
  assert.equal(d.received,400);assert.equal(d.paid,90);assert.equal(d.net,310);
  assert.equal(d.receivable,600);assert.equal(d.payable,50);assert.equal(d.forecast,860);
  assert.equal(d.unlinkedExpenses,90);assert.equal(d.monthly[0].Recebido,400);
});
test('OS antiga com atividade no mês mantém todos os custos e agrega corretamente ao cliente',()=>{
  const s=fixture();s.financialEntries.at(-1).osId=undefined;
  const d=buildFinancialAnalytics(s,month,'2026-12-09');const r=d.orders[0];
  assert.equal(d.orders.length,1);assert.equal(r.materialCost,200);assert.equal(r.laborCost,200);
  assert.equal(r.totalCost,400);assert.equal(r.margin,600);assert.equal(r.received,400);
  assert.equal(d.clients[0].result,600);assert.equal(d.clients[0].receivable,600);
});
test('salário vinculado substitui mão de obra estimada sem somar duas vezes',()=>{
  const s=fixture();s.financialEntries.at(-1).osId=undefined;
  s.financialEntries.push(entry('salary','Saída',250,'Pago','2026-11-01','os1','Salários'));
  const r=buildFinancialAnalytics(s,month,'2026-12-09').orders[0];
  assert.equal(r.laborCost,250);assert.equal(r.laborCostEstimated,200);assert.equal(r.totalCost,450);
});
test('custo/hora zero explícito e venda zero não são trocados por valores padrão',()=>{
  const s=fixture();s.operators[0].hourlyRate=0;s.workOrders[0].estimatedRevenue=0;
  const r=buildFinancialAnalytics(s,month,'2026-12-09').orders[0];
  assert.equal(r.laborCost,0);assert.equal(r.plannedRevenue,0);assert.equal(r.marginPct,null);
});
test('alertas enxergam vencidos fora do período e excluem contas pagas',()=>{
  const s=fixture();s.financialEntries.push(entry('old','Entrada',300,'Pendente','2026-09-01'));
  const d=buildFinancialAnalytics(s,month,'2026-12-09');
  assert.ok(d.overdue.some(e=>e.id==='old'));assert.ok(!d.overdue.some(e=>e.id==='material'));
});
test('base vazia produz valores finitos e listas vazias',()=>{
  const d=buildFinancialAnalytics({clients:[],operators:[],workOrders:[],timeLogs:[],financialEntries:[],defaultHourlyRate:0},()=>true,'2026-12-09');
  assert.equal(d.net,0);assert.deepEqual(d.clients,[]);assert.deepEqual(d.orders,[]);
});
