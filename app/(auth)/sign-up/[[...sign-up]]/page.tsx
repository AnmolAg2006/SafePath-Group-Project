import PageTransition from "@/components/PageTransition"
import { SignUp } from "@clerk/nextjs"

export default function SignUpPage() {
  return (
    <PageTransition>
      <main className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="flex w-full max-w-md flex-col items-center">
          <img src="/logo.svg" alt="SafePath" className="mb-6 h-12 w-auto" />
          <SignUp
            appearance={{
              elements: {
                card: "rounded-xl shadow-lg",
                headerTitle: "text-2xl font-bold",
                formButtonPrimary: "bg-blue-600 hover:bg-blue-700",
              },
            }}
          />
        </div>
      </main>
    </PageTransition>
  )
}