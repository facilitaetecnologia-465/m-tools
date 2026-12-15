import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardCheck, History, MoreHorizontal, UserCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UpdateAppButton } from '../ui/UpdateAppButton';

export const OperatorLayout: React.FC = () => {
  const { state, setRole, activeOperatorId, setActiveOperatorId } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [menu,setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const activeOperators = state.operators.filter(o=>o.status==='Ativo');
  useEffect(() => { setRole('operator'); }, [setRole]);
  const current = activeOperators.find(o=>o.id===activeOperatorId) || activeOperators[0];
  useEffect(()=>{if(current && current.id!==activeOperatorId)setActiveOperatorId(current.id);},[current?.id,activeOperatorId,setActiveOperatorId]);
  useEffect(()=>setMenu(false),[location.pathname]);
  useEffect(()=>{
    if(!menu)return;
    const click=(e:PointerEvent)=>{if(!menuRef.current?.contains(e.target as Node))setMenu(false);};
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false);};
    document.addEventListener('pointerdown',click);document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('pointerdown',click);document.removeEventListener('keydown',key);};
  },[menu]);
  const navClass=({isActive}:{isActive:boolean})=>`min-h-11 px-3 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 ${isActive?'bg-blue-600 text-white':'text-slate-300 hover:bg-white/10'}`;
  return <div className="min-h-screen flex flex-col bg-[#eef3fa] text-slate-900 pb-20 md:pb-0">
    <header className="sticky top-0 z-30 bg-[#0b192c] text-white shadow-sm no-print"><div className="max-w-7xl mx-auto px-3 py-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3"><LinkLogo /><nav className="hidden md:flex gap-1"><NavLink to="/colaborador" end className={navClass}><ClipboardCheck className="w-4 h-4" />Produção</NavLink><NavLink to="/colaborador/historico" className={navClass}><History className="w-4 h-4" />Histórico</NavLink></nav></div>
      <div className="flex items-center gap-1.5"><UpdateAppButton compact /><div className="flex items-center gap-1 px-2 rounded-xl bg-white/10">{current?.imageUrl?<img src={current.imageUrl} alt="" className="w-6 h-6 rounded-full object-cover" />:<UserCircle2 className="w-5 h-5 text-sky-300" />}<select aria-label="Selecionar colaborador" value={current?.id||''} onChange={e=>setActiveOperatorId(e.target.value)} className="min-h-11 max-w-[190px] sm:max-w-[250px] bg-transparent text-xs sm:text-sm font-bold focus:outline-none">{activeOperators.map(o=><option key={o.id} value={o.id} className="bg-slate-900 text-white">{o.name}</option>)}</select></div>
      <div ref={menuRef} className="relative"><button aria-label="Opções do colaborador" aria-expanded={menu} onClick={()=>setMenu(v=>!v)} className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10"><MoreHorizontal className="w-5 h-5" /></button>{menu&&<div className="absolute right-0 mt-2 w-44 bg-white text-slate-700 border border-slate-200 rounded-xl shadow-xl p-1 z-40"><button onClick={()=>navigate('/')} className="w-full text-left min-h-12 px-3 rounded-lg text-sm font-bold text-rose-600 hover:bg-rose-50">Sair do tablet</button></div>}</div></div>
    </div></header>
    <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4"><Outlet /></main>
    <nav aria-label="Navegação do colaborador" className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0b192c] px-3 py-2 grid grid-cols-2 gap-2 no-print"><NavLink to="/colaborador" end className={navClass}><ClipboardCheck className="w-5 h-5" />Produção</NavLink><NavLink to="/colaborador/historico" className={navClass}><History className="w-5 h-5" />Histórico</NavLink></nav>
  </div>;
};
const LinkLogo = () => <img src="/logo-mandre.png" alt="M.André Tools" className="h-8 w-auto max-w-[160px] object-contain rounded-lg" />;
