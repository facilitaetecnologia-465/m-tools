import type { AppState, FinancialEntry } from '../../types/index.ts';

const sum = (entries: FinancialEntry[]) => entries.reduce((s, e) => s + e.amount, 0);
export function buildFinancialAnalytics(state: AppState, matches: (date: string) => boolean, today: string, now = Date.now()) {
  const entries = state.financialEntries.filter(e => matches(e.date));
  const income = entries.filter(e => e.type === 'Entrada');
  const expenses = entries.filter(e => e.type === 'Saída');
  const received = sum(income.filter(e => e.status === 'Pago'));
  const paid = sum(expenses.filter(e => e.status === 'Pago'));
  const receivable = sum(income.filter(e => e.status !== 'Pago'));
  const payable = sum(expenses.filter(e => e.status !== 'Pago'));
  // All open commitments remain visible even when their entry date is outside the period.
  const pending = state.financialEntries.filter(e => e.status !== 'Pago').sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = pending.filter(e => e.dueDate < today || e.status === 'Atrasado');
  const activeIds = new Set(entries.map(e => e.osId).filter(Boolean));
  state.timeLogs.filter(l => matches(l.startedAt.slice(0,10))).forEach(l => activeIds.add(l.osId));
  const orders = state.workOrders.filter(os => matches(os.openedAt) || activeIds.has(os.id)).map(os => {
    // Lifetime cost avoids comparing the full selling price against only one month's costs.
    const linked = state.financialEntries.filter(e => e.osId === os.id);
    const revenue = sum(linked.filter(e => e.type === 'Entrada'));
    const received = sum(linked.filter(e => e.type === 'Entrada' && e.status === 'Pago'));
    const materialCost = sum(linked.filter(e => e.type === 'Saída' && e.category === 'Matéria-prima'));
    const outsourcedCost = sum(linked.filter(e => e.type === 'Saída' && e.category === 'Serviços terceirizados'));
    const salaryAllocated = sum(linked.filter(e => e.type === 'Saída' && e.category === 'Salários'));
    const otherCosts = sum(linked.filter(e => e.type === 'Saída' && !['Matéria-prima','Serviços terceirizados','Salários'].includes(e.category)));
    let productiveMs = 0, laborCostEstimated = 0;
    state.timeLogs.filter(l => l.osId === os.id).forEach(log => {
      const ms = log.productiveIntervals.reduce((s,i) => s + Math.max(0, (i.end ? Date.parse(i.end) : now) - Date.parse(i.start)), 0);
      const rate = state.operators.find(o => o.id === log.operatorId)?.hourlyRate ?? state.defaultHourlyRate;
      productiveMs += ms;
      laborCostEstimated += ms / 3600000 * rate;
    });
    // Explicit salary allocation replaces the workshop estimate, avoiding duplicate labor.
    const laborCost = salaryAllocated > 0 ? salaryAllocated : laborCostEstimated;
    const partsCost = os.parts.reduce((total, part) => total + ((part.costItems?.length ? part.costItems.reduce((s, item) => s + item.amount, 0) : part.estimatedCost) || 0), 0);
    const totalCost = materialCost + outsourcedCost + otherCosts + laborCost + partsCost;
    const plannedRevenue = os.estimatedRevenue ?? revenue;
    const margin = plannedRevenue - totalCost;
    return { os, client: state.clients.find(c => c.id === os.clientId), revenue, received,
      plannedRevenue, materialCost, outsourcedCost, otherCosts, productiveMs, laborCostEstimated,
      laborCost, salaryAllocated, partsCost, totalCost, margin, marginPct: plannedRevenue > 0 ? margin / plannedRevenue * 100 : null,
      contribution: revenue - totalCost };
  });
  const clients = state.clients.map(client => {
    const rows = orders.filter(r => r.os.clientId === client.id);
    const revenue = rows.reduce((s,r) => s+r.revenue,0);
    const received = rows.reduce((s,r) => s+r.received,0);
    const cost = rows.reduce((s,r) => s+r.totalCost,0);
    return { client, rows, revenue, received, cost, result: revenue-cost, receivable: revenue-received,
      marginPct: revenue > 0 ? (revenue-cost)/revenue*100 : null };
  }).filter(c => c.rows.length).sort((a,b) => b.revenue-a.revenue);
  const monthly = new Map<string, {label:string; Recebido:number; Pago:number; Resultado:number}>();
  entries.filter(e => e.status === 'Pago').forEach(e => {
    const key = e.date.slice(0,7);
    const row = monthly.get(key) ?? {label:key,Recebido:0,Pago:0,Resultado:0};
    row[e.type === 'Entrada' ? 'Recebido' : 'Pago'] += e.amount;
    row.Resultado = row.Recebido-row.Pago;
    monthly.set(key,row);
  });
  const categories = new Map<string,number>();
  expenses.forEach(e => categories.set(e.category,(categories.get(e.category)??0)+e.amount));
  const unlinked = entries.filter(e => !e.osId || !state.workOrders.some(o => o.id === e.osId));
  return { entries, received, paid, receivable, payable, net: received-paid,
    forecast: received-paid+receivable-payable, income:sum(income), expenses:sum(expenses),
    pending, overdue, orders, clients, monthly:Array.from(monthly.values()).sort((a,b)=>a.label.localeCompare(b.label)),
    categories:Array.from(categories,([name,value])=>({name,value})).sort((a,b)=>b.value-a.value),
    unlinkedRevenue:sum(unlinked.filter(e=>e.type==='Entrada')),
    unlinkedExpenses:sum(unlinked.filter(e=>e.type==='Saída')) };
}
export type FinancialAnalytics = ReturnType<typeof buildFinancialAnalytics>;
