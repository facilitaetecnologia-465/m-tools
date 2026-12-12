import {
  Zap,
  Droplets,
  Car,
  Fuel,
  Utensils,
  Users,
  Wrench,
  Hammer,
  Package,
  Building2,
  Wifi,
  Receipt,
  HardHat,
  Briefcase,
  TrendingUp,
  Settings,
  Milestone,
  CircleDollarSign,
  Tag,
  LucideIcon,
} from 'lucide-react';
import { FinancialCategory, FinancialEntryType } from '../types';

export type FinancialGroupId =
  | 'receitas'
  | 'producao'
  | 'estrutura'
  | 'frota'
  | 'pessoal';

export interface FinancialCategoryMeta {
  name: FinancialCategory;
  type: FinancialEntryType;
  group: FinancialGroupId;
  groupLabel: string;
  icon: LucideIcon;
  badgeClass: string;
  hexColor: string;
}

export const FINANCIAL_GROUPS: {
  id: FinancialGroupId;
  label: string;
  type: FinancialEntryType;
  description: string;
  accentBg: string;
  accentText: string;
  borderColor: string;
}[] = [
  {
    id: 'receitas',
    label: 'Receitas & Faturamento',
    type: 'Entrada',
    description: 'Fabricação, serviços e manutenção de moldes',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    borderColor: 'border-emerald-200',
  },
  {
    id: 'producao',
    label: 'Produção & Oficina',
    type: 'Saída',
    description: 'Aços, ferramentas de corte, terceirização e máquinas',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-700',
    borderColor: 'border-indigo-200',
  },
  {
    id: 'estrutura',
    label: 'Estrutura & Contas Fixas',
    type: 'Saída',
    description: 'Energia, água, aluguel, internet e impostos',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
    borderColor: 'border-amber-200',
  },
  {
    id: 'frota',
    label: 'Frota & Deslocamento',
    type: 'Saída',
    description: 'Veículos, gasolina/diesel e pedágios',
    accentBg: 'bg-orange-50',
    accentText: 'text-orange-700',
    borderColor: 'border-orange-200',
  },
  {
    id: 'pessoal',
    label: 'Pessoal & Alimentação',
    type: 'Saída',
    description: 'Salários, alimentação, EPIs e administrativo',
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-700',
    borderColor: 'border-rose-200',
  },
];

export const FINANCIAL_CATEGORY_LIST: FinancialCategoryMeta[] = [
  // Receitas (Entradas)
  {
    name: 'Fabricação de ferramentas',
    type: 'Entrada',
    group: 'receitas',
    groupLabel: 'Receitas',
    icon: Hammer,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    hexColor: '#10b981',
  },
  {
    name: 'Venda de serviços',
    type: 'Entrada',
    group: 'receitas',
    groupLabel: 'Receitas',
    icon: TrendingUp,
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    hexColor: '#14b8a6',
  },
  {
    name: 'Manutenção de moldes',
    type: 'Entrada',
    group: 'receitas',
    groupLabel: 'Receitas',
    icon: Wrench,
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    hexColor: '#0284c7',
  },
  {
    name: 'Outras receitas',
    type: 'Entrada',
    group: 'receitas',
    groupLabel: 'Receitas',
    icon: CircleDollarSign,
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    hexColor: '#06b6d4',
  },

  // Produção & Oficina (Saídas)
  {
    name: 'Matéria-prima',
    type: 'Saída',
    group: 'producao',
    groupLabel: 'Produção & Oficina',
    icon: Package,
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    hexColor: '#4f46e5',
  },
  {
    name: 'Ferramentas de corte',
    type: 'Saída',
    group: 'producao',
    groupLabel: 'Produção & Oficina',
    icon: Wrench,
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    hexColor: '#7c3aed',
  },
  {
    name: 'Serviços terceirizados',
    type: 'Saída',
    group: 'producao',
    groupLabel: 'Produção & Oficina',
    icon: Briefcase,
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    hexColor: '#9333ea',
  },
  {
    name: 'Manutenção de máquinas',
    type: 'Saída',
    group: 'producao',
    groupLabel: 'Produção & Oficina',
    icon: Settings,
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    hexColor: '#2563eb',
  },

  // Estrutura & Contas Fixas (Saídas)
  {
    name: 'Energia elétrica',
    type: 'Saída',
    group: 'estrutura',
    groupLabel: 'Estrutura & Contas Fixas',
    icon: Zap,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    hexColor: '#d97706',
  },
  {
    name: 'Água e saneamento',
    type: 'Saída',
    group: 'estrutura',
    groupLabel: 'Estrutura & Contas Fixas',
    icon: Droplets,
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    hexColor: '#0ea5e9',
  },
  {
    name: 'Aluguel e condomínio',
    type: 'Saída',
    group: 'estrutura',
    groupLabel: 'Estrutura & Contas Fixas',
    icon: Building2,
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    hexColor: '#475569',
  },
  {
    name: 'Internet e telefonia',
    type: 'Saída',
    group: 'estrutura',
    groupLabel: 'Estrutura & Contas Fixas',
    icon: Wifi,
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    hexColor: '#0891b2',
  },
  {
    name: 'Impostos e taxas',
    type: 'Saída',
    group: 'estrutura',
    groupLabel: 'Estrutura & Contas Fixas',
    icon: Receipt,
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
    hexColor: '#dc2626',
  },

  // Frota & Deslocamento (Saídas)
  {
    name: 'Veículos e frota',
    type: 'Saída',
    group: 'frota',
    groupLabel: 'Frota & Deslocamento',
    icon: Car,
    badgeClass: 'bg-blue-50 text-blue-900 border-blue-200',
    hexColor: '#1e3a8a',
  },
  {
    name: 'Combustível',
    type: 'Saída',
    group: 'frota',
    groupLabel: 'Frota & Deslocamento',
    icon: Fuel,
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    hexColor: '#ea580c',
  },
  {
    name: 'Pedágio e estacionamento',
    type: 'Saída',
    group: 'frota',
    groupLabel: 'Frota & Deslocamento',
    icon: Milestone,
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    hexColor: '#ca8a04',
  },

  // Pessoal & Administrativo (Saídas)
  {
    name: 'Salários',
    type: 'Saída',
    group: 'pessoal',
    groupLabel: 'Pessoal & Alimentação',
    icon: Users,
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    hexColor: '#1d4ed8',
  },
  {
    name: 'Alimentação',
    type: 'Saída',
    group: 'pessoal',
    groupLabel: 'Pessoal & Alimentação',
    icon: Utensils,
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    hexColor: '#e11d48',
  },
  {
    name: 'EPIs e uniformes',
    type: 'Saída',
    group: 'pessoal',
    groupLabel: 'Pessoal & Alimentação',
    icon: HardHat,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    hexColor: '#059669',
  },
  {
    name: 'Administrativo e escritório',
    type: 'Saída',
    group: 'pessoal',
    groupLabel: 'Pessoal & Alimentação',
    icon: Briefcase,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    hexColor: '#64748b',
  },
  {
    name: 'Outros',
    type: 'Saída',
    group: 'pessoal',
    groupLabel: 'Pessoal & Alimentação',
    icon: Tag,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    hexColor: '#64748b',
  },
];

const FALLBACK_META: FinancialCategoryMeta = {
  name: 'Outros',
  type: 'Saída',
  group: 'pessoal',
  groupLabel: 'Outros',
  icon: Tag,
  badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  hexColor: '#64748b',
};

export function getCategoryMeta(category: FinancialCategory): FinancialCategoryMeta {
  if (category === 'Manutenção') {
    return (
      FINANCIAL_CATEGORY_LIST.find((c) => c.name === 'Manutenção de máquinas') || FALLBACK_META
    );
  }
  return FINANCIAL_CATEGORY_LIST.find((c) => c.name === category) || FALLBACK_META;
}

export function getCategoriesByType(type: FinancialEntryType): FinancialCategoryMeta[] {
  return FINANCIAL_CATEGORY_LIST.filter((c) => c.type === type);
}
