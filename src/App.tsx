import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import type { ComponentType } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { AuthProvider, useAuth } from "@/auth/auth-context";
import Dashboard from "@/pages/dashboard";
import UploadData from "@/pages/upload";
import Members from "@/pages/members";
import NotFound from "@/pages/not-found";
import Summary from "@/pages/summary";
import SafetyCampaign from "@/pages/safety-campaign";
import Sosialisasi from "@/pages/sosialisasi";
import SafetyTalk from "@/pages/safety-talk";
import SafetyTalkPostTest from "@/pages/safety-talk-post-test";
import SafetyTalkPostTestReport from "@/pages/safety-talk-post-test-report";
import Login from "@/pages/login";
import FTW from "@/pages/ftw";
import FTWMonitoring from "@/pages/ftw-monitoring";
import FTWApproval from "@/pages/ftw-approval";
import FTWManagement from "@/pages/ftw-management";
import P5M from "@/pages/p5m";
import P5MCorrectionRequest from "@/pages/p5m-correction-request";
import P5MCorrectionApproval from "@/pages/p5m-correction-approval";
import P5MManagement from "@/pages/p5m-management";
import P5MMonitoring from "@/pages/p5m-monitoring";
import ReportDiscipline from "@/pages/report-discipline";
import { GlobalSearchProvider } from "@/search/global-search-context";
import DomainAnnouncement from "@/pages/domain-announcement";

const queryClient = new QueryClient();

function AdminRoute({ component: Component }: { component: ComponentType }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Memeriksa sesi...</div>;
  return isAdmin ? <Component /> : <Redirect to="/" />;
}

function FTWMonitoringRoute({ component: Component }: { component: ComponentType }) {
  const { role, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Memeriksa sesi...</div>;
  return ["admin", "pjo", "supervisor"].includes(role) ? <Component /> : <Redirect to="/" />;
}

function SupervisorRoute({ component: Component }: { component: ComponentType }) {
  const { role, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Memeriksa sesi...</div>;
  return role === "supervisor" ? <Component /> : <Redirect to="/" />;
}

function P5MMonitoringRoute({ component: Component }: { component: ComponentType }) {
  const { role, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Memeriksa sesi...</div>;
  return ["admin", "pjo"].includes(role) ? <Component /> : <Redirect to="/" />;
}

function Router() {
  const { mustChangePassword, loading } = useAuth();
  const [location] = useLocation();
  if (!loading && mustChangePassword && location !== "/login") return <Redirect to={"/login?returnTo=" + encodeURIComponent(location + window.location.search)} />;
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/login" component={Login} />
      <Route path="/ftw" component={FTW} />
      <Route path="/report-discipline"><FTWMonitoringRoute component={ReportDiscipline} /></Route>
      <Route path="/ftw/approval"><FTWMonitoringRoute component={FTWApproval} /></Route>
      <Route path="/ftw/monitoring"><FTWMonitoringRoute component={FTWMonitoring} /></Route>
      <Route path="/management/ftw"><AdminRoute component={FTWManagement} /></Route>
      <Route path="/p5m" component={P5M} />
      <Route path="/p5m/corrections"><SupervisorRoute component={P5MCorrectionRequest} /></Route>
      <Route path="/approval/p5m-corrections"><AdminRoute component={P5MCorrectionApproval} /></Route>
      <Route path="/p5m/monitoring"><P5MMonitoringRoute component={P5MMonitoring} /></Route>
      <Route path="/management/p5m"><AdminRoute component={P5MManagement} /></Route>
      <Route path="/upload">
        <AdminRoute component={UploadData} />
      </Route>
      <Route path="/members">
        <AdminRoute component={Members} />
      </Route>
      <Route path="/summary" component={Summary} />
      <Route path="/safety-campaign" component={SafetyCampaign} />
      <Route path="/sosialisasi" component={Sosialisasi} />
      <Route path="/safety-talk" component={SafetyTalk} />
      <Route path="/safety-talk-post-test" component={SafetyTalkPostTest} />
      <Route path="/safety-talk-post-test/reports"><AdminRoute component={SafetyTalkPostTestReport} /></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const isLegacyDomain = typeof window !== "undefined"
    && ((window.location.hostname === "m-safe.vercel.app" && params?.get("legacy") !== "1")
      || params?.get("announcement-preview") === "1");

  if (isLegacyDomain) return <DomainAnnouncement />;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <GlobalSearchProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Layout><Router /></Layout>
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </GlobalSearchProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
