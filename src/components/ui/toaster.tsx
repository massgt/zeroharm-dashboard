import { Check } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()
  const hasCenteredSuccess = toasts.some(({ title, variant }) =>
    variant === "success" || title === "Login berhasil" || title === "Logout berhasil"
  )

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        const isAuthSuccess =
          title === "Login berhasil" || title === "Logout berhasil"
        const isSuccess = props.variant === "success" || isAuthSuccess

        return (
          <Toast
            key={id}
            {...props}
            duration={isSuccess ? (isAuthSuccess ? 1800 : 2200) : props.duration}
            className={
              isSuccess
                ? "auth-success-toast pointer-events-auto relative flex w-full max-w-[340px] flex-col items-center gap-2 overflow-hidden rounded-2xl border border-emerald-100 bg-white px-6 py-5 text-center shadow-2xl"
                : undefined
            }
          >
            {isSuccess && (
              <div className="auth-success-icon !h-12 !w-12 !border-[3px]" aria-hidden="true">
                <Check className="auth-success-check !h-6 !w-6" strokeWidth={3} />
              </div>
            )}
            <div className="grid justify-items-center gap-1">
              {title && (
                <ToastTitle className={isSuccess ? "text-base font-bold text-slate-900" : undefined}>
                  {title}
                </ToastTitle>
              )}
              {description && (
                <ToastDescription className={isSuccess ? "mt-0.5 text-xs leading-relaxed text-slate-500" : undefined}>
                  {description}
                </ToastDescription>
              )}
            </div>
            {action}
          </Toast>
        )
      })}
      <ToastViewport
        className={
          hasCenteredSuccess
            ? "auth-success-viewport !fixed !inset-0 !bottom-0 !right-0 !top-0 !z-[100] !flex !h-screen !w-screen !max-w-none !translate-x-0 !translate-y-0 !flex-col !items-center !justify-center !p-4 pointer-events-none"
            : undefined
        }
      />
    </ToastProvider>
  )
}
