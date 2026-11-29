import { lazy, Suspense } from "react";
import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import type { ComponentType } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { AuthProvider, useAuth } from "@/auth/auth-context";
const Dashboard = lazy(() => import("@/pages/dashboard"));
const UploadData = lazy(() => import("@/pages/upload"));
const Members = lazy(() => import("@/pages/members"));
const NotFound = lazy(() => import("@/pages/not-found"));
const Summary = lazy(() => import("@/pages/summary"));
const SafetyCampaign = lazy(() => import("@/pages/safety-campaign"));
const Sosialisasi = lazy(() => import("@/pages/sosialisasi"));
const SafetyTalk = lazy(() => import("@/pages/safety-talk"));
const Login = lazy(() => import("@/pages/login"));

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <div className="text-sm text-muted-foreground">Memuat halaman...</div>
    </div>
  );
}

const queryClient = new QueryClient();

function AdminRoute({ component: Component }: { component: ComponentType }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Memeriksa sesi...</div>;
  return isAdmin ? <Component /> : <Redirect to="/" />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/login" component={Login} />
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
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Layout>
              <Suspense fallback={<PageLoader />}>
                <Router />
              </Suspense>
            </Layout>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
