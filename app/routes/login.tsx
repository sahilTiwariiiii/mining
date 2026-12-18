import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { IconPick, IconTruckDelivery, IconReportMoney, IconUserCircle, IconEye, IconInfoCircle, IconCircleCheck, IconLogin2, IconUser, IconLock } from "@tabler/icons-react";
import { ROLES, setSession, type Role } from "@/lib/session";

export function meta() {
  return [{ title: "SAG ERP - Login" }];
}

const NAV = [
  { label: "Mining Operations", icon: IconPick, active: true, children: [] },
  {
    label: "Sales & Dispatch Reporting",
    icon: IconTruckDelivery,
    children: [
      { label: "Financial Information", icon: IconReportMoney },
    ],
  },
];

export default function Login() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("owner");

  function submit(e: FormEvent) {
    e.preventDefault();
    setSession({ name: name.trim() || "Demo User", role });
    navigate("/", { replace: true });
  }

  return (
    <div className="flex h-screen min-h-[600px] flex-col bg-[#dfe7f0] font-sans text-[#1b2b3f]">
      <header className="flex h-16 shrink-0 items-center justify-between bg-gradient-to-r from-[#1c3d63] via-[#27598a] to-[#1c3d63] px-4 text-white shadow-md">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 48 40" className="h-9 w-11" aria-hidden>
            <path d="M24 2 L46 38 H2 Z" fill="#f4f7fb" />
            <path d="M24 2 L34 20 L28 20 L24 13 L20 20 L14 20 Z" fill="#f2b705" />
            <path d="M14 38 L24 22 L34 38 Z" fill="#f2b705" />
          </svg>
          <div className="leading-tight">
            <div className="text-lg font-bold tracking-wide">Shri Anand Group</div>
            <div className="text-xs text-[#cfe0f2]">Mining, Sales &amp; Accounts Management</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold tracking-wide">
          <IconUserCircle size={20} />
          SAG ERP PORTAL
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav className="flex w-56 shrink-0 flex-col gap-1 border-r border-[#b7c6d6] bg-[#eef3f8] py-2 text-[13px]">
          {NAV.map(({ label, icon: Icon, active, children }) => (
            <div key={label}>
              <div
                className={`flex items-center gap-2 px-3 py-2 ${active ? "bg-[#c9daec] font-semibold text-[#143a64]" : "text-[#2c4661] hover:bg-[#dbe7f3]"}`}
              >
                <Icon size={18} className={active ? "text-[#1f5f9e]" : "text-[#4f7396]"} />
                {label}
              </div>
              {children.map(({ label: childLabel, icon: ChildIcon }) => (
                <div key={childLabel} className="flex items-center gap-2 py-1.5 pl-9 pr-3 text-[#2c4661] hover:bg-[#dbe7f3]">
                  <ChildIcon size={16} className="text-[#4f7396]" />
                  {childLabel}
                </div>
              ))}
            </div>
          ))}
        </nav>

        <main className="relative flex min-w-0 flex-1 overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 bg-cover bg-bottom"
            style={{ backgroundImage: "url(/login/mining-bg.webp)" }}
          />
          <div aria-hidden className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#e3ebf4] via-[#e3ebf4]/95 to-transparent" />

          <div className="relative z-10 flex w-full flex-col justify-between p-8">
            <div className="max-w-md">
              <div className="text-2xl text-[#33507a]">Welcome to</div>
              <div className="text-4xl font-extrabold text-[#1c3d63]">Shri Anand Group</div>
              <div className="mt-1 text-sm text-[#4d6480]">Mining, Sales &amp; Accounts Management</div>
            </div>

            <form
              onSubmit={submit}
              className="ml-auto w-[380px] overflow-hidden rounded-sm border border-[#8fa6bf] bg-white shadow-2xl"
            >
              <div className="flex items-center gap-2 bg-gradient-to-r from-[#1f5f9e] to-[#2d78b8] px-3 py-2 text-sm font-semibold text-white">
                <IconLogin2 size={16} />
                Sign in to your workspace
              </div>
              <div className="space-y-3 p-4 text-[13px]">
                <p className="text-[12px] text-[#5b6b7e]">Enter your credentials and select your operational role.</p>
                <label className="block font-semibold text-[#2a3f58]">
                  User ID
                  <div className="mt-1 flex h-9 items-center gap-2 border border-[#9db0c5] bg-white px-2 focus-within:border-[#1f5f9e]">
                    <IconUser size={16} className="text-[#6a7f96]" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. rajesh.kumar"
                      className="h-full w-full bg-transparent font-normal outline-none placeholder:text-[#9aa8b8]"
                    />
                  </div>
                </label>
                <label className="block font-semibold text-[#2a3f58]">
                  Password
                  <div className="mt-1 flex h-9 items-center gap-2 border border-[#9db0c5] bg-white px-2 focus-within:border-[#1f5f9e]">
                    <IconLock size={16} className="text-[#6a7f96]" />
                    <input type="password" placeholder="••••••••" className="h-full w-full bg-transparent font-normal outline-none" />
                    <IconEye size={16} className="text-[#6a7f96]" />
                  </div>
                </label>
                <label className="block font-semibold text-[#2a3f58]">
                  Login as
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    className="mt-1 h-9 w-full border border-[#9db0c5] bg-white px-2 font-normal outline-none focus:border-[#1f5f9e]"
                  >
                    {(Object.keys(ROLES) as Role[]).map((r) => (
                      <option key={r} value={r}>{ROLES[r].label}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="flex h-10 w-full items-center justify-center gap-2 border border-[#1f5f9e] bg-gradient-to-b from-[#cfe4f7] to-[#a9cbeb] font-bold text-[#143a64] hover:brightness-105"
                >
                  <span className="text-[#2e7d32]">➜</span> Log In
                </button>
                <div className="flex gap-2 border border-[#c9d7e6] bg-[#f3f7fb] p-2 text-[12px] text-[#3b5270]">
                  <IconInfoCircle size={16} className="mt-0.5 shrink-0 text-[#1f5f9e]" />
                  <span>Demo sign-in: any user ID and password work. The selected role decides which dashboard sections show.</span>
                </div>
              </div>
            </form>
          </div>
        </main>
      </div>

      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-[#b7c6d6] bg-[#eef3f8] px-3 text-[12px] text-[#2c4661]">
        <div className="flex items-center gap-2">
          <IconCircleCheck size={15} className="text-[#2e7d32]" />
          Ready
        </div>
        <div>SAG ERP Portal | Version 1.0.0</div>
      </footer>
    </div>
  );
}
