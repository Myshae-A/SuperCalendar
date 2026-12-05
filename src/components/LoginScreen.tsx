"use client";

import React, { useState } from "react";
import { CalendarDays, AlertCircle } from "lucide-react";

interface LoginScreenProps {
  firebaseReady: boolean;
  authError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onStartLocalPreview?: (email: string) => void;
}

export function LoginScreen({
  firebaseReady,
  authError,
  onGoogleSignIn,
  onStartLocalPreview,
}: LoginScreenProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    try {
      setSigningIn(true);
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f1f3f4] p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-lg border border-gray-200 overflow-hidden">
        {/* Top Teal Banner matching the Year sheet */}
        <div className="bg-[#004561] px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center">
              <CalendarDays className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Annual Calendar
              </h1>
              <p className="text-xs text-white/80">
                Personal Google Sheets-style Calendar
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {firebaseReady ? (
            <>
              <p className="text-[14px] text-gray-600 leading-relaxed">
                Sign in with your Google account to open your personal annual and
                monthly calendars. Every user&apos;s calendar years and notes are
                saved privately to their account.
              </p>

              {authError && (
                <div className="flex items-start gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-[13px] text-red-700">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="w-full flex items-center justify-center gap-3 rounded-md border border-gray-300 bg-white px-4 py-2.5 text-[14px] font-medium text-gray-800 shadow-xs hover:bg-gray-50 active:bg-gray-100 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {signingIn ? "Signing in..." : "Sign in with Google"}
              </button>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md bg-amber-50 border border-amber-200 p-3.5 text-[13px] text-amber-900 space-y-1.5">
                <p className="font-semibold">Firebase Config Required for Cloud Login</p>
                <p>
                  Add your Firebase web app credentials to{" "}
                  <code className="bg-amber-100 px-1 rounded">.env.local</code>{" "}
                  (see <code className="bg-amber-100 px-1 rounded">.env.example</code>)
                  and enable Google Sign-In + Firestore in the Firebase Console.
                </p>
              </div>

              {onStartLocalPreview && (
                <div className="space-y-2 pt-1">
                  <p className="text-[12.5px] font-medium text-gray-600">
                    Local UI Preview (in-memory only, before Firebase is linked):
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => onStartLocalPreview("bak2skool33@gmail.com")}
                      className="w-full text-left px-3.5 py-2 rounded-md border border-gray-300 text-[13px] hover:bg-gray-50 cursor-pointer"
                    >
                      Preview as <strong>bak2skool33@gmail.com</strong> (2026 seeded)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLocalPreview("allenmyshae@gmail.com")}
                      className="w-full text-left px-3.5 py-2 rounded-md border border-gray-300 text-[13px] hover:bg-gray-50 cursor-pointer"
                    >
                      Preview as <strong>allenmyshae@gmail.com</strong> (2026 seeded)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLocalPreview("newuser@gmail.com")}
                      className="w-full text-left px-3.5 py-2 rounded-md border border-gray-300 text-[13px] hover:bg-gray-50 cursor-pointer"
                    >
                      Preview as <strong>newuser@gmail.com</strong> (blank calendar)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
