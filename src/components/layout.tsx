import { Link, useLocation } from "wouter";
import { useEffect, useRef, useState } from "react";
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
	ClipboardCheck,
	Megaphone,
	Menu,
	BookOpen,
	LogIn,
	LogOut,
} from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { customFetch } from "@/api-client/custom-fetch";

import CompanyLogo from "../assets/LogoMVM.png";
import CompanyLogoExpanded from "../assets/LogoMVM2.png";
import userLogo from "@/assets/user.png";

type UserNotification = { id: string; type: string; title: string; message: string; entityType?: string | null; entityId?: string | null; readAt?: string | null; createdAt: string };

function decodeVapidPublicKey(value: string): Uint8Array {
	const padding = "=".repeat((4 - value.length % 4) % 4);
	const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
	const raw = window.atob(base64);
	return Uint8Array.from(raw, character => character.charCodeAt(0));
}

export function Layout({ children }: { children: React.ReactNode }) {
	const [location, setLocation] = useLocation();
	const [sidebarOpen, setSidebarOpen] = useState(false);
	const [profileOpen, setProfileOpen] = useState(false);
	const [sidebarProfileOpen, setSidebarProfileOpen] = useState(false);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [notificationsOpen, setNotificationsOpen] = useState(false);
	const [notifications, setNotifications] = useState<UserNotification[]>([]);
	const [notificationsLoading, setNotificationsLoading] = useState(false);
	const [pushEnabled, setPushEnabled] = useState(false);
	const [pushBusy, setPushBusy] = useState(false);
	const [pushDeviceCount, setPushDeviceCount] = useState(0);
	const [pushWelcomeOpen, setPushWelcomeOpen] = useState(false);
	const [notificationPage, setNotificationPage] = useState(1);
	const notificationPageSize = 7;
	const notificationPageCount = Math.max(1, Math.ceil(notifications.length / notificationPageSize));
	const visibleNotifications = notifications.slice((notificationPage - 1) * notificationPageSize, notificationPage * notificationPageSize);
	const notificationMenuRef = useRef<HTMLDivElement>(null);
	const settingsMenuRef = useRef<HTMLDivElement>(null);
	const profileMenuRef = useRef<HTMLDivElement>(null);
	const sidebarProfileMenuRef = useRef<HTMLDivElement>(null);
	const { isAdmin, isAuthenticated, role, nik, displayName, jabatan, logout } = useAuth();
	const { toast } = useToast();
	const { query: globalSearch, setQuery: setGlobalSearch } = useGlobalSearch();

	useEffect(() => {
		const handleOutsideInteraction = (event: PointerEvent) => {
			const target = event.target as Node;
			if (!notificationMenuRef.current?.contains(target)) setNotificationsOpen(false);
			if (!settingsMenuRef.current?.contains(target)) setSettingsOpen(false);
			if (!profileMenuRef.current?.contains(target)) setProfileOpen(false);
			if (!sidebarProfileMenuRef.current?.contains(target)) setSidebarProfileOpen(false);
		};
		const handleEscape = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			setNotificationsOpen(false);
			setSettingsOpen(false);
			setProfileOpen(false);
			setSidebarProfileOpen(false);
		};
		document.addEventListener("pointerdown", handleOutsideInteraction);
		document.addEventListener("keydown", handleEscape);
		return () => {
			document.removeEventListener("pointerdown", handleOutsideInteraction);
			document.removeEventListener("keydown", handleEscape);
		};
	}, []);

	useEffect(() => {
		setNotificationsOpen(false);
		setSettingsOpen(false);
		setProfileOpen(false);
		setSidebarProfileOpen(false);
	}, [location]);

	const loadNotifications = async () => {
		if (!isAuthenticated) { setNotifications([]); return; }
		setNotificationsLoading(true);
		try {
			const rows = await customFetch<UserNotification[]>("/api/notifications/mine", { responseType: "json", credentials: "include" });
			setNotifications(rows);
			setNotificationPage(1);
		} catch (error) {
			toast({ title: "Notifikasi belum dapat dimuat", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
		} finally { setNotificationsLoading(false); }
	};
	useEffect(() => {
		if (!isAuthenticated) { setNotifications([]); return; }
		let active = true;
		const refreshNotifications = async () => {
			try {
				const rows = await customFetch<UserNotification[]>("/api/notifications/mine", { responseType: "json", credentials: "include" });
				if (active) {
					setNotifications(rows);
					setNotificationPage(page => Math.min(page, Math.max(1, Math.ceil(rows.length / notificationPageSize))));
				}
			} catch { /* Notification polling must not interrupt the main dashboard. */ }
		};
		void refreshNotifications();
		const interval = window.setInterval(() => { void refreshNotifications(); }, 60000);
		return () => { active = false; window.clearInterval(interval); };
	}, [isAuthenticated]);

	const loadPushDevices = async () => {
		if (!isAuthenticated) { setPushEnabled(false); setPushDeviceCount(0); return; }
		try {
			let rows = await customFetch<Array<{ id: string; endpoint: string }>>("/api/notifications/push-subscriptions", { responseType: "json", credentials: "include" });
			if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Notification.permission === "granted") {
				const registration = await navigator.serviceWorker.ready;
				let subscription = await registration.pushManager.getSubscription();
				if (!subscription) {
					const keyResult = await customFetch<{ publicKey: string }>("/api/notifications/push-public-key", { responseType: "json", credentials: "include" });
					subscription = await registration.pushManager.subscribe({
						userVisibleOnly: true,
						applicationServerKey: decodeVapidPublicKey(keyResult.publicKey),
					});
				}
				if (!rows.some(row => row.endpoint === subscription!.endpoint)) {
					await customFetch("/api/notifications/push-subscriptions", {
						method: "POST", responseType: "json", credentials: "include",
						body: JSON.stringify(subscription.toJSON()),
					});
					rows = await customFetch<Array<{ id: string; endpoint: string }>>("/api/notifications/push-subscriptions", { responseType: "json", credentials: "include" });
				}
				setPushEnabled(rows.some(row => row.endpoint === subscription!.endpoint));
			} else setPushEnabled(false);
			setPushDeviceCount(rows.length);
		} catch { setPushEnabled(false); }
	};
	useEffect(() => {
		if (!isAuthenticated || !("Notification" in window)) return;
		if (Notification.permission === "granted") return;
		setPushWelcomeOpen(true);
	}, [isAuthenticated]);
	useEffect(() => { void loadPushDevices(); }, [isAuthenticated]);

	const enablePushOnThisDevice = async () => {
		setPushWelcomeOpen(false);
		if (pushBusy) return;
		if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
			toast({ title: "Perangkat belum mendukung", description: "Browser ini belum mendukung Web Push.", variant: "destructive" });
			return;
		}
		if (!window.isSecureContext) {
			toast({ title: "Koneksi tidak aman", description: "Aktivasi notifikasi memerlukan HTTPS.", variant: "destructive" });
			return;
		}
		setPushBusy(true);
		try {
			const keyResult = await customFetch<{ publicKey: string }>("/api/notifications/push-public-key", { responseType: "json", credentials: "include" });
			const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
			if (permission !== "granted") throw new Error("Izin notifikasi tidak diberikan pada browser.");
			const registration = await navigator.serviceWorker.ready;
			let subscription = await registration.pushManager.getSubscription();
			if (!subscription) {
				subscription = await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: decodeVapidPublicKey(keyResult.publicKey),
				});
			}
			await customFetch("/api/notifications/push-subscriptions", {
				method: "POST", responseType: "json", credentials: "include",
				body: JSON.stringify(subscription.toJSON()),
			});
			setPushEnabled(true);
			await loadPushDevices();
			toast({ title: "Notifikasi perangkat aktif", description: "Perangkat ini sudah terdaftar untuk menerima push notification." });
		} catch (error) {
			toast({ title: "Aktivasi notifikasi gagal", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
		} finally { setPushBusy(false); }
	};
	const disablePushOnThisDevice = async () => {
		if (pushBusy) return;
		setPushBusy(true);
		try {
			const registration = await navigator.serviceWorker.getRegistration("/");
			const subscription = await registration?.pushManager.getSubscription();
			if (subscription) {
				const rows = await customFetch<Array<{ id: string; endpoint: string }>>("/api/notifications/push-subscriptions", { responseType: "json", credentials: "include" });
				const current = rows.find(row => row.endpoint === subscription.endpoint);
				if (current) await customFetch("/api/notifications/push-subscriptions/" + current.id, { method: "DELETE", responseType: "json", credentials: "include" });
				await subscription.unsubscribe();
			}
			setPushEnabled(false);
			await loadPushDevices();
			toast({ title: "Notifikasi perangkat dinonaktifkan" });
		} catch (error) {
			toast({ title: "Tidak dapat menonaktifkan perangkat", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
		} finally { setPushBusy(false); }
	};
	const sendTestPush = async () => {
		if (pushBusy) return;
		setPushBusy(true);
		try {
			const result = await customFetch<{ sent: number; total: number }>("/api/notifications/test-push", { method: "POST", responseType: "json", credentials: "include" });
			toast({ title: "Tes push dikirim", description: result.sent + " dari " + result.total + " perangkat menerima permintaan push." });
		} catch (error) {
			toast({ title: "Tes push gagal", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
		} finally { setPushBusy(false); }
	};

	const markNotificationRead = async (id: string) => {
		try {
			await customFetch("/api/notifications/" + id + "/read", { method: "PATCH", responseType: "json", credentials: "include" });
			setNotifications(rows => rows.map(item => item.id === id ? { ...item, readAt: new Date().toISOString() } : item));
		} catch (error) {
			toast({ title: "Notifikasi belum dapat ditandai", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
		}
	};
	const markAllNotificationsRead = async () => {
		try {
			await customFetch("/api/notifications/read-all", { method: "PATCH", responseType: "json", credentials: "include" });
			setNotifications(rows => rows.map(item => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
		} catch (error) {
			toast({ title: "Notifikasi belum dapat ditandai", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
		}
	};
	const unreadNotificationCount = notifications.filter(item => !item.readAt).length;
	const openNotification = async (item: UserNotification) => {
		if (!item.readAt) await markNotificationRead(item.id);
		setNotificationsOpen(false);
		if (item.type === "P5M_CORRECTION_REQUESTED" || item.entityType === "p5m_responsibility_correction") setLocation("/approval/p5m-corrections");
		else if (item.type === "FTW_NEW_QUEUE") setLocation("/ftw/approval");
		else if (item.entityType === "ftw_submission") setLocation("/ftw");
	};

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
		{ href: "/safety-talk", icon: Activity, label: "Monitoring Safety Talk", section: "SAFETY TALK" },
		{ href: "/safety-talk-post-test", icon: ClipboardCheck, label: "Post Test" },
		{ href: "/sosialisasi", icon: BookOpen, label: "Sosialisasi IBPR & GR", section: "SAFETY PROGRAM" },
		{ href: "/safety-campaign", icon: Megaphone, label: "Safety Campaign" },
		...(["supervisor", "pjo"].includes(role) || isAdmin ? [{ href: "/p5m", icon: Activity, label: "Pelaporan P5M", section: "P5M" }, ...(["pjo"].includes(role) || isAdmin ? [{ href: "/p5m/monitoring", icon: FileBarChart, label: "Monitoring P5M" }] : []), ...(role === "supervisor" ? [{ href: "/p5m/corrections", icon: ClipboardCheck, label: "Pengajuan Koreksi P5M" }] : [])] : []),
		...(["worker", "supervisor", "pjo"].includes(role) || isAdmin ? [
			{ href: "/ftw", icon: BookOpen, label: "Fit to Work (FTW)", section: "FIT TO WORK" },
			...(["supervisor", "pjo"].includes(role) || isAdmin ? [{ href: "/ftw/monitoring", icon: FileBarChart, label: "Monitoring FTW" }] : []),
		] : []),
		...((isAdmin || ["supervisor", "pjo"].includes(role)) ? [
			...(isAdmin ? [{ href: "/approval/p5m-corrections", icon: ClipboardCheck, label: "Approval Koreksi P5M", section: "APPROVAL" }] : [{ href: "/ftw/approval", icon: ClipboardCheck, label: "Approval FTW", section: "APPROVAL" }]),
			...(isAdmin ? [{ href: "/ftw/approval", icon: ClipboardCheck, label: "Approval FTW" }] : []),
		] : []),
		...(["supervisor", "pjo"].includes(role) || isAdmin ? [{ href: "/report-discipline", icon: ClipboardCheck, label: "Kedisiplinan Pelaporan", section: "MONITORING LAPORAN" }] : []),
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
				<div ref={sidebarProfileMenuRef} className="shrink-0 p-3 border-t border-sidebar-border ">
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
						{pushWelcomeOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="push-welcome-title">
							<div className="w-full max-w-sm rounded-xl border bg-card p-5 shadow-2xl">
								<h2 id="push-welcome-title" className="text-base font-semibold">Aktifkan notifikasi perangkat?</h2>
								<p className="mt-2 text-sm leading-relaxed text-muted-foreground">{Notification.permission === "denied" ? "Izin notifikasi saat ini diblokir oleh browser. Ubah izin Notifications menjadi Allow melalui pengaturan situs browser, lalu muat ulang dashboard untuk mengaktifkannya." : "Izinkan Zero Harm 2.0 mengirim pemberitahuan penting meskipun dashboard tidak sedang dibuka. Izin browser hanya akan diminta setelah Anda menekan tombol di bawah."}</p>
								<div className="mt-4 flex flex-col items-center gap-2">
									<Button className="w-full" onClick={() => { if (Notification.permission === "denied") { toast({ title: "Izin notifikasi diblokir", description: "Klik ikon pengaturan situs di samping alamat browser, ubah Notifications menjadi Allow, lalu muat ulang dashboard." }); return; } void enablePushOnThisDevice(); }}>Aktifkan Notifikasi</Button>
									<button type="button" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => setPushWelcomeOpen(false)}>Nanti saja</button>
								</div>
							</div>
						</div>}
						<div ref={notificationMenuRef} className="relative">
							<Button
								variant="ghost"
								size="icon"
								aria-label="Notifikasi"
								aria-expanded={notificationsOpen}
								className="relative shrink-0 text-muted-foreground"
								disabled={!isAuthenticated}
								onClick={() => { setNotificationsOpen(open => !open); if (!notificationsOpen) void loadNotifications(); }}
							>
								<Bell className="h-5 w-5" />
								{unreadNotificationCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>}
							</Button>
							{notificationsOpen && isAuthenticated && <div className="fixed inset-x-2 top-[4.25rem] z-50 mx-auto w-auto max-w-sm rounded-xl border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:mx-0 sm:w-[min(92vw,24rem)]">
								<div className="flex items-center justify-between border-b p-3"><div><p className="font-semibold">Notifikasi</p><p className="text-xs text-muted-foreground">{unreadNotificationCount} belum dibaca</p></div><Button size="sm" variant="ghost" disabled={unreadNotificationCount===0} onClick={() => void markAllNotificationsRead()}>Tandai semua dibaca</Button></div>

								<div className="border-b p-3">
									<div className="mb-2 flex items-center justify-between gap-2">
										<div><p className="text-sm font-medium">Notifikasi perangkat</p><p className="text-xs text-muted-foreground">{pushEnabled ? "Aktif di perangkat ini" : "Belum aktif di perangkat ini"} · {pushDeviceCount} perangkat terdaftar</p></div>
										{pushEnabled ? <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700">Aktif</span> : <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">Nonaktif</span>}
									</div>
									<div className="flex flex-wrap gap-2">
										{pushEnabled ? <Button size="sm" variant="outline" disabled={pushBusy} onClick={() => void disablePushOnThisDevice()}>Nonaktifkan perangkat ini</Button> : <Button size="sm" disabled={pushBusy} onClick={() => void enablePushOnThisDevice()}>{pushBusy ? "Memproses..." : "Aktifkan di perangkat ini"}</Button>}
										{pushEnabled && <Button size="sm" variant="outline" disabled={pushBusy} onClick={() => void sendTestPush()}>Tes notifikasi</Button>}
									</div>
								</div>
								<div className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain p-2 sm:max-h-[65vh]">
									{notificationsLoading ? <p className="p-4 text-center text-sm text-muted-foreground">Memuat notifikasi...</p> : notifications.length===0 ? <p className="p-4 text-center text-sm text-muted-foreground">Belum ada notifikasi.</p> : visibleNotifications.map(item => <button key={item.id} type="button" onClick={() => { void openNotification(item); }} className={`mb-1 w-full rounded-lg p-3 text-left transition-colors hover:bg-muted/70 ${item.readAt ? "opacity-70" : "bg-primary/5"}`}><div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{item.title}</p>{!item.readAt && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary"/>}</div><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.message}</p><p className="mt-2 text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Makassar" })} WITA</p></button>)}
									{notifications.length > notificationPageSize && <div className="flex items-center justify-between border-t px-3 py-2">
										<span className="text-[11px] text-muted-foreground">Halaman {notificationPage} dari {notificationPageCount} · {notifications.length} notifikasi</span>
										<div className="flex gap-1">
											<Button size="sm" variant="outline" disabled={notificationPage === 1} onClick={() => setNotificationPage(page => Math.max(1, page - 1))}>Sebelumnya</Button>
											<Button size="sm" variant="outline" disabled={notificationPage >= notificationPageCount} onClick={() => setNotificationPage(page => Math.min(notificationPageCount, page + 1))}>Berikutnya</Button>
										</div>
									</div>}
								</div>
							</div>}
						</div>

						<div ref={settingsMenuRef} className="relative hidden sm:block">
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
							<div ref={profileMenuRef} className="relative flex items-center gap-2">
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
