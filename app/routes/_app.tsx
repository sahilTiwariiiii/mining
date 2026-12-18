import * as Icons from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { GROUPS, MODULES } from "@/lib/mining-data";
import { OFFICES } from "@/lib/sag-data";
import { useErp } from "@/lib/erp-store";
import { clearSession, getSession, useSession } from "@/lib/session";
import { ROLES } from "@/lib/session";
import { MineIcon } from "@/components/mine-icon";

export const Ico = (n: string) => (Icons as any)[n] ?? Icons.IconCircle;

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 border-l-4 px-3 py-1.5 ${isActive ? "border-amber-400 bg-[#1f3a5f] !text-white" : "border-transparent text-[#1a2433] hover:bg-[#fff3c4]"}`;

const sectionClass = "border-y border-[#b8c1cc] bg-gradient-to-b from-[#f4f6f9] to-[#cfd7e1] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1f3a5f]";

export default function Shell() {
  const navigate = useNavigate();
  const session = useSession();
  const { pathname } = useLocation();
  const sitesCount = useErp((s) => s.sites.length);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getSession()) navigate("/login", { replace: true });
    else setReady(true);
  }, [navigate]);

  if (!ready || !session) return null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#dde3ea] text-[#1a2433]">
      <div className="flex h-9 items-center gap-3 bg-gradient-to-b from-[#2d4f7c] to-[#16304f] px-3 text-white">
        <Icons.IconMountain size={20} className="text-amber-400" />
        <Link to="/" className="text-[13px] font-bold tracking-widest">SAG ERP <span className="font-normal opacity-70">- Mining, Sales &amp; Accounts</span></Link>
        <div className="ml-auto flex items-center gap-4 text-[11px] opacity-90">
          <span>Fin. Year: <b>2026-27</b></span>
          <span className="flex items-center gap-1"><Icons.IconUserCircle size={16} />{session.name} ({ROLES[session.role].label})</span>
          <button onClick={() => { clearSession(); navigate("/login", { replace: true }); }} className="flex items-center gap-1 border border-white/40 px-2 py-0.5 hover:bg-white/10"><Icons.IconLogout size={12} />Logout</button>
        </div>
      </div>
      <div className="flex h-7 items-center gap-1 border-b border-[#9aa6b5] bg-gradient-to-b from-[#f6f8fb] to-[#d9e0e8] px-2 text-[11px]">
        {["File","Edit","View","Masters","Transactions","Reports","Utilities","Help"].map(x=>x==="Masters"?<Link key={x} to="/masters" className="px-2 py-0.5 hover:bg-[#fff3c4]">{x}</Link>:<span key={x} className="cursor-default px-2 py-0.5 hover:bg-[#fff3c4]">{x}</span>)}
        <span className="ml-auto text-muted-foreground">10-Dec-2026 | Shift: Morning</span>
      </div>
      <div className="flex min-h-0 flex-1">
        <aside className="w-56 shrink-0 overflow-y-auto border-r border-[#9aa6b5] bg-[#e8edf3]">
          <NavLink to="/" end className={linkClass}><Icons.IconLayoutDashboard size={16}/>Dashboard</NavLink>
          <div className={sectionClass}>Onsite</div>
          <NavLink to="/mines" className={({ isActive }) => linkClass({ isActive: isActive || pathname.startsWith("/site/") })}><MineIcon size={18}/>Mines <span className="ml-auto text-[10px] text-[#4a5668]">{sitesCount}</span></NavLink>
          <NavLink to="/material-master" className={linkClass}><Icons.IconBox size={16}/>Material Master</NavLink>
          <NavLink to="/stockyards" className={linkClass}><Icons.IconBuildingWarehouse size={16}/>Stockyards</NavLink>
          <NavLink to="/masters" className={linkClass}><Icons.IconAddressBook size={16}/>Masters</NavLink>
          <div className={sectionClass}>Offsite</div>
          {OFFICES.map(o=><NavLink key={o.id} to={`/office/${o.id}`} className={linkClass}><Icons.IconBuildingSkyscraper size={16} className="text-[#2d6fb0]"/>{o.name}</NavLink>)}
          {GROUPS.map(g=>(
            <div key={g}>
              <div className={sectionClass}>{g}</div>
              {MODULES.filter(x=>x.group===g).map(x=>{const I=Ico(x.icon);return(
                <NavLink key={x.slug} to={`/m/${x.slug}`} className={linkClass}><I size={16}/>{x.name}</NavLink>)})}
            </div>))}
        </aside>
        <main className="min-w-0 flex-1 overflow-auto p-3"><Outlet /></main>
      </div>
      <div className="flex h-6 items-center gap-4 border-t border-[#9aa6b5] bg-[#d9e0e8] px-3 text-[11px]">
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-green-600" />Connected: DB-PRD-01</span><span>Server: SAG-APP-01</span><span className="ml-auto">Role: {ROLES[session.role].label}</span>
      </div>
    </div>
  );
}
