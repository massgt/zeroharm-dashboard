import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useGlobalSearch } from "@/search/global-search-context";
import { useAuth } from "@/auth/auth-context";
import {
	Shield,
	Activity,
	Upload,
	Users,
	Search,
	Bell,
	Settings,
	FileBarChart,
	Megaphone,
	Menu,
	BookOpen,
	LogIn,
	LogOut,
} from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

import CompanyLogo from "../assets/LogoMVM.png";
import CompanyLogoExpanded from "../assets/LogoMVM2.png";
import userLogo from "@/assets/user.png";

export function Layout({ children }: { children: React.ReactNode }) {
	const [location, setLocation] = useLocation();
	const [sidebarOpen, setSidebarOpen] = useState(false);
	const [profileOpen, setProfileOpen] = useState(false);
	const [sidebarProfileOpen, setSidebarProfileOpen] = useState(false);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const { isAdmin, isAuthenticated, role, nik, displayName, jabatan, logout } = useAuth();
	const { toast } = useToast();
	const { query: globalSearch, setQuery: setGlobalSearch } = useGlobalSearch();

	const handleLogout = async () => {
		try {
			await logout();
			setProfileOpen(false);
			setSidebarProfileOpen(false);
			setSettingsOpen(false);
			setSidebarOpen(false);
			setLocation("/");
			toast({
				title: "Logout berhasil",
				description: "Anda telah keluar dari sesi pengguna.",
			});
		} catch (error) {
			toast({
				title: "Logout belum terkonfirmasi",
				description: error instanceof Error ? error.message : "Terjadi kesalahan saat mengakhiri sesi.",
				variant: "destructive",
			});
		}
	};

	const navItems = [
		{ href: "/", icon: Activity, label: "Dashboard", section: "MONITORING" },
		{ href: "/summary", icon: FileBarChart, label: "Summary SAP" },
		{ href: "/safety-talk", icon: Activity, label: "Safety Talk", section: "SAFETY PROGRAM" },
		{ href: "/sosialisasi", icon: BookOpen, label: "Sosialisasi IBPR & GR" },
		{ href: "/safety-campaign", icon: Megaphone, label: "Safety Campaign" },
		...(["supervisor", "pjo"].includes(role) || isAdmin ? [{ href: "/p5m", icon: Activity, label: "Pelaporan P5M", section: "P5M" }, ...(["pjo"].includes(role) || isAdmin ? [{ href: "/p5m/monitoring", icon: FileBarChart, label: "Monitoring P5M" }] : [])] : []),
		...(["worker", "supervisor", "pjo"].includes(role) || isAdmin ? [{ href: "/ftw", icon: BookOpen, label: "Fit to Work (FTW)", section: "FIT TO WORK" }] : []),
		...(["supervisor", "pjo"].includes(role) || isAdmin ? [{ href: "/ftw/monitoring", icon: FileBarChart, label: "Monitoring FTW" }] : []),
		...(isAdmin ? [
			{ href: "/upload", icon: Upload, label: "Upload Data", section: "DATA MANAGEMENT" },
			{ href: "/members", icon: Users, label: "Kelola Anggota" },
			{ href: "/management/p5m", icon: Settings, label: "Management Data P5M" },
			{ href: "/management/ftw", icon: Settings, label: "Management Data FTW" },
		] : []),
	];

	return (
		<div className="flex h-screen w-full bg-background overflow-hidden">
			{/* Mobile overlay */}
			{sidebarOpen && (
				<button
					type="button"
					aria-label="Tutup menu"
					className="fixed inset-0 z-40 bg-black/40 md:hidden"
					onClick={() => setSidebarOpen(false)}
				/>
			)}

			{/* =========================================================
          SIDEBAR
          Desktop:
          collapsed = 64px
          hover     = 256px

          Mobile:
          drawer    = 256px
      ========================================================= */}
			<aside
				className={`
          group
          fixed inset-y-0 left-0 z-50
          flex flex-col
          bg-sidebar text-sidebar-foreground
          border-r border-sidebar-border
          overflow-hidden

          transform
          transition-[width,transform]
          duration-200
          ease-out

       w-64

md:relative
md:translate-x-0
md:w-16
md:hover:w-64
md:shrink-0

${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
			>
				{/* =====================================================
            SIDEBAR HEADER / LOGO
            ===================================================== */}
				<div
					className="
    h-16
    flex
    items-center
    shrink-0
    border-b border-sidebar-border
    overflow-hidden
    px-6

    md:px-2
    md:group-hover:px-6

    transition-[padding]
    duration-200
  "
				>
					{/* =====================================================
      MOBILE
      Sidebar terbuka = expanded logo
      Sidebar tertutup = tidak terlihat karena drawer tertutup
  ===================================================== */}
					<div className="flex md:hidden items-center">
						<img
							src={CompanyLogoExpanded}
							alt="SAP Monitoring"
							className="h-10 w-auto shrink-0"
						/>
						<div className="ml-2">
							<div className="font-bold tracking-tight text-base leading-tight py-0.5">
								SAP Monitoring
							</div>

							<div className="text-[12px] text-sidebar-foreground/50 leading-tight ">
								PT. Minergo Visi Maxima
							</div>
						</div>
					</div>

					{/* =====================================================
                  DESKTOP
                  Collapsed = CompanyLogo
                  Hover    = CompanyLogoExpanded + title
              ===================================================== */}
					<div className="hidden md:flex items-center min-w-0 w-full">
						{/* Logo collapsed */}
						<img
							src={CompanyLogo}
							alt="MVM Logo"
							className="
        h-9
        w-9
        shrink-0
        md:group-hover:hidden
      "
						/>

						{/* Logo expanded + title */}
						<div
							className="
        hidden
        md:group-hover:flex
        items-center
        min-w-0
      "
						>
							<img
								src={CompanyLogoExpanded}
								alt="MVM Logo"
								className="h-10 w-auto shrink-0"
							/>

							<div className="ml-2 overflow-hidden whitespace-nowrap">
								<div className="font-bold tracking-tight text-base leading-tight">
									SAP Monitoring
								</div>

								<div className="text-[12px] text-sidebar-foreground/50 leading-tight">
									PT. Minergo Visi Maxima
								</div>
							</div>
						</div>
					</div>
				</div>

				{/* =====================================================
            NAVIGATION
        ===================================================== */}
				<div
					className="
            flex-1
            py-6
            px-2
            md:px-2
            md:group-hover:px-4
            space-y-1
            overflow-y-auto
            transition-[padding]
            duration-200
          "
				>
					{/* Section title */}
					<div className="mb-4 px-2">
						{/* Desktop collapsed */}
						<span
							className="
      hidden
      md:block
      md:group-hover:hidden
      text-xs
      font-semibold
      text-sidebar-foreground/50
      text-center
    "
						>
							---
						</span>

						{/* Desktop expanded + Mobile */}
						<span
							className="
      block
      md:hidden
      md:group-hover:block
      text-xs
      font-semibold
      text-sidebar-foreground/50
      uppercase
      tracking-wider
      whitespace-nowrap
      text-left
    "
						>
							Program Zero Harm 2.0
						</span>
					</div>

					{/* Navigation items */}
					{navItems.map((item) => {
						const isActive = location === item.href;

						return (
							<div key={item.href} className="contents">
							{item.section && (
								<div className="mb-1 mt-6 px-3 text-sm font-semibold tracking-wide text-sidebar-foreground/75 md:group-hover:block md:hidden">
									{item.section}
								</div>
							)}
							<div className="ml-2 md:ml-0 md:group-hover:ml-3 transition-[margin] duration-200">
							<Link
								href={item.href}
								onClick={() => setSidebarOpen(false)}
							>
								<div
									className={`
                    flex
                    items-center
                    rounded-md
                    cursor-pointer
                    transition-colors
                    duration-150

                    px-3
                    py-2

                    md:justify-center
                    md:group-hover:justify-start

                    ${
											isActive
												? "bg-sidebar-primary text-sidebar-primary-foreground"
												: "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
										}
                  `}
									title={item.label}
									data-testid={`nav-${item.label
										.toLowerCase()
										.replace(/\s+/g, "-")}`}
								>
									<item.icon
										className="
                      h-4 w-4
                      shrink-0
                      md:mr-0
                      md:group-hover:mr-3
                      transition-[margin]
                      duration-200
                    "
									/>

									<span
										className="
                      ml-3
                      md:ml-0
                      md:max-w-0
                      md:opacity-0
                      md:group-hover:max-w-[180px]
                      md:group-hover:opacity-100
                      md:group-hover:ml-0

                      overflow-hidden
                      whitespace-nowrap

                      font-medium
                      text-sm

                      transition-all
                      duration-200
                    "
									>
										{item.label}
									</span>
								</div>
							</Link>
							</div>
							</div>
						);
					})}
				</div>

				{/* =====================================================
            USER PROFILE
        ===================================================== */}
				<div className="shrink-0 p-3 border-t border-sidebar-border ">
					<button
						type="button"
						aria-label="Buka menu profil"
						aria-expanded={sidebarProfileOpen}
						aria-controls="sidebar-profile-actions"
						onClick={() => setSidebarProfileOpen(open => !open)}
						className="
                flex w-full
                items-center
                justify-start
                md:justify-center
                md:group-hover:justify-start
                p-2
                md:px-0
                md:group-hover:px-2
                rounded-md
                cursor-pointer
                text-left
                hover:bg-sidebar-accent
                transition-all
                duration-200
            "
					>
						<Avatar
							className="
                h-8 w-8
                shrink-0
                bg-sidebar-accent
                border
                border-sidebar-border
                left-1.5
              "
						>
							<img
								src={userLogo}
								alt="User"
								className="h-full w-full object-cover"
							/>
						</Avatar>

						<div
							className="
                ml-3
                overflow-hidden
                whitespace-nowrap
                text-left
                md:max-w-0
                md:opacity-0
                md:group-hover:max-w-[150px]
                md:group-hover:opacity-100
                transition-all
                duration-200
              "
						>
							<div className="text-sm font-medium truncate">{displayName}</div>
							<div className="text-xs text-sidebar-foreground/60 truncate">
								{jabatan} · {nik ?? "—"}
							</div>
						</div>
					</button>

					{isAuthenticated && sidebarProfileOpen && (
						<div id="sidebar-profile-actions" className="mt-2">
							<Button
								variant="ghost"
								onClick={() => void handleLogout()}
								aria-label="Logout"
								className="w-full justify-center gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive md:group-hover:justify-start"
							>
								<LogOut className="h-4 w-4 shrink-0" />
								<span className="inline md:max-w-0 md:overflow-hidden md:opacity-0 md:group-hover:max-w-[140px] md:group-hover:opacity-100 transition-all duration-200">Logout</span>
							</Button>
						</div>
					)}

					{/* Footer */}
					<div
						className="
              hidden
              md:block

              mt-2
              text-xs
              text-sidebar-foreground/60
              text-center
              font-medium

              whitespace-nowrap
              overflow-hidden

              max-w-0
              opacity-0

              md:group-hover:max-w-[220px]
              md:group-hover:opacity-100

              transition-all
              duration-200
            "
					>
						Provided by HSE Dept. MVM ©️ 2026
					</div>
				</div>
			</aside>

			{/* =========================================================
          MAIN CONTENT
      ========================================================= */}
			<main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden touch-pan-y">
				{/* =====================================================
            TOP NAVBAR
        ===================================================== */}
				<header
					className="
            sticky
            top-0
            z-30
            h-14
            md:h-16
            flex
            items-center
            justify-between
            px-3
            md:px-6
            border-b
            bg-card
            shrink-0
            shadow-sm
          "
				>
					{/* Mobile header */}
					<div className="flex min-w-0 items-center gap-2 md:hidden">
						<Button
							variant="ghost"
							size="icon"
							aria-label="Buka menu"
							className="shrink-0"
							onClick={() => setSidebarOpen(true)}
						>
							<Menu className="h-5 w-5" />
						</Button>

						<Link
							href="/"
							onClick={() => setSidebarOpen(false)}
							aria-label="Kembali ke Dashboard"
							className="flex min-w-0 items-center gap-2 rounded-md py-1 pr-1 transition-opacity hover:opacity-80"
						>
							<img
								src={CompanyLogo}
								alt="MVM Logo"
								className="h-5 w-5 shrink-0"
							/>

							<span className="whitespace-nowrap text-sm font-bold tracking-tight">Zero Harm 2.0</span>
						</Link>
					</div>

					{/* Desktop search */}
					<div
						className="
              hidden
              md:flex
              items-center
              bg-muted/50
              rounded-md
              px-3
              py-1.5
              w-96
              border
              border-border
            "
					>
						<Search className="h-4 w-4 text-muted-foreground mr-2" />

						<input
							type="search"
							value={globalSearch}
							onChange={event => setGlobalSearch(event.target.value)}
							aria-label="Cari data pada halaman aktif"
							placeholder={location === "/ftw/monitoring" ? "Cari nama, NIK, jabatan, kategori, status..." : location === "/p5m/monitoring" ? "Cari pengawas, NIK, tema, shift, status..." : "Cari data pada halaman ini..."}
							className="
                bg-transparent
                border-none
                outline-none
                text-sm
                w-full
                text-foreground
                placeholder:text-muted-foreground
              "
						/>
					</div>

					{/* Right actions */}
					<div className="flex shrink-0 items-center gap-1 md:gap-4">
						<Button
							variant="ghost"
							size="icon"
							className="relative shrink-0 text-muted-foreground"
						>
							<Bell className="h-5 w-5" />

							<span
								className="
                  absolute
                  top-1.5
                  right-1.5
                  h-2
                  w-2
                  rounded-full
                  bg-destructive
                  border
                  border-card
                "
							/>
						</Button>

						<div className="relative hidden sm:block">
							<Button
								variant="ghost"
								size="icon"
								aria-label="Pengaturan"
								aria-expanded={settingsOpen}
								className="text-muted-foreground"
								onClick={() => setSettingsOpen(open => !open)}
							>
								<Settings className="h-5 w-5" />
							</Button>
							{settingsOpen && isAuthenticated && (
								<div className="absolute right-0 top-11 z-50 w-48 rounded-xl border bg-card p-2 shadow-xl">
									<Button
									variant="ghost"
									className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
									onClick={() => { setSettingsOpen(false); void handleLogout(); }}
								>
									<LogOut className="h-4 w-4" />Logout
								</Button>
								</div>
							)}
						</div>
						{isAuthenticated ? (
							<div className="relative flex items-center gap-2">
								<span className="hidden text-sm text-muted-foreground lg:inline">Halo, <b className="text-foreground">{displayName}</b></span>
								<Button variant="ghost" size="icon" aria-label="Buka profil pengguna" aria-expanded={profileOpen} onClick={() => setProfileOpen(open => !open)} className="rounded-full p-0">
									<Avatar className="h-9 w-9 border"><img src={userLogo} alt="Profil pengguna" className="h-full w-full object-cover"/></Avatar>
								</Button>
								{profileOpen && <div className="absolute right-0 top-12 z-50 w-64 rounded-xl border bg-card p-3 shadow-xl">
									<div className="border-b pb-3"><p className="font-semibold">{displayName}</p><p className="text-xs text-muted-foreground">{jabatan}</p><p className="mt-1 text-xs text-muted-foreground">NIK: {nik ?? "—"}</p></div>
									<Button variant="ghost" className="mt-2 w-full justify-start gap-2 text-destructive hover:text-destructive" onClick={() => { setProfileOpen(false); void handleLogout(); }}><LogOut className="h-4 w-4"/>Logout</Button>
								</div>}
							</div>
						) : (
							<Link href="/login" className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-input bg-background px-2.5 text-xs font-semibold shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground sm:gap-2 sm:px-3 sm:text-sm">
								<LogIn className="h-4 w-4" /><span>Login</span>
							</Link>
						)}
					</div>
				</header>

				{/* =====================================================
            PAGE CONTENT
        ===================================================== */}
				<div className="p-4 md:p-8">
					<div className="w-full">{children}</div>
				</div>
			</main>
		</div>
	);
}
