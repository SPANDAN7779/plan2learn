'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authAPI } from '@/services/api';
import { getSafeNextRoute } from '@/lib/authRouting';
import { useSplash } from '@/context/SplashContext';
import { AuthenticatedUser } from '@/types';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const FALLBACK_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '192302751238-oapbc9avo7g4eaoq6ok373p1j3k07nlp.apps.googleusercontent.com';

interface GoogleSignInButtonProps {
  mode?: 'signin' | 'signup';
  className?: string;
  onSuccess?: (user: AuthenticatedUser) => void;
  onError?: (error: string) => void;
}

export default function GoogleSignInButton({
  mode = 'signin',
  className = '',
  onSuccess,
  onError,
}: GoogleSignInButtonProps) {
  const { triggerSplash } = useSplash();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isGisReady, setIsGisReady] = useState(false);
  const buttonContainerRef = useRef<HTMLDivElement>(null);

  const reportError = useCallback(
    (msg: string) => {
      if (onError) {
        setErrorMessage(null);
        onError(msg);
      } else {
        setErrorMessage(msg);
      }
    },
    [onError]
  );

  const handleCredentialResponse = useCallback(
    async (response: { credential: string }) => {
      if (!response.credential) {
        reportError('Google authentication did not return a valid credential.');
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const result = await authAPI.googleLogin(response.credential);
        const user = result.data.user;
        if (!user) {
          reportError('Google sign-in succeeded but user profile could not be loaded.');
          return;
        }
        onSuccess?.(user);

        const next =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('next')
            : null;
        const targetRoute = getSafeNextRoute(next, user);
        triggerSplash({ destination: targetRoute });
      } catch (err: unknown) {
        const axiosLike =
          typeof err === 'object' && err !== null && 'response' in err
            ? (err as { response?: { status?: number; data?: { detail?: string } } })
            : undefined;
        const hasResponse = Boolean(axiosLike?.response);
        const errorDetail = axiosLike?.response?.data?.detail;
        const msg = !hasResponse
          ? 'Cannot reach the authentication server. Please make sure the backend is running.'
          : errorDetail || 'Unable to authenticate with Google. Please try again.';
        reportError(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [onSuccess, reportError, triggerSplash]
  );

  useEffect(() => {
    let isCancelled = false;

    async function initGis() {
      let clientId = FALLBACK_CLIENT_ID;
      try {
        const config = await authAPI.getGoogleAuthConfig();
        if (config.client_id && !config.client_id.startsWith('your-')) {
          clientId = config.client_id;
        }
      } catch {
        // Fallback to client-side env / constant
      }

      if (!clientId) return;

      if (!window.google?.accounts?.id) {
        await new Promise<void>((resolve, reject) => {
          const existingScript = document.querySelector<HTMLScriptElement>(
            `script[src="${GIS_SCRIPT_URL}"]`
          );
          if (existingScript) {
            if (existingScript.dataset.loaded === 'true') {
              resolve();
              return;
            }
            existingScript.addEventListener('load', () => resolve(), { once: true });
            existingScript.addEventListener(
              'error',
              () => reject(new Error('Failed to load Google script')),
              { once: true }
            );
            return;
          }
          const script = document.createElement('script');
          script.src = GIS_SCRIPT_URL;
          script.async = true;
          script.defer = true;
          script.onload = () => {
            script.dataset.loaded = 'true';
            resolve();
          };
          script.onerror = () => reject(new Error('Failed to load Google script'));
          document.head.appendChild(script);
        });
      }

      if (isCancelled) return;

      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        if (buttonContainerRef.current) {
          const containerWidth = buttonContainerRef.current.offsetWidth || 380;
          const clampedWidth = Math.min(400, Math.max(240, containerWidth));
          buttonContainerRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(buttonContainerRef.current, {
            type: 'standard',
            theme: 'filled_black',
            size: 'large',
            text: mode === 'signup' ? 'signup_with' : 'signin_with',
            shape: 'rectangular',
            logo_alignment: 'left',
            width: clampedWidth,
          });
        }

        setIsGisReady(true);
      }
    }

    initGis().catch((err) => {
      console.warn('Google Identity Services init failed:', err);
    });

    return () => {
      isCancelled = true;
    };
  }, [mode, handleCredentialResponse]);

  return (
    <div className={`w-full flex flex-col items-center ${className}`}>
      <div className="w-full relative flex items-center justify-center min-h-[44px]">
        <div
          ref={buttonContainerRef}
          className={`w-full flex justify-center [&>div]:!w-full [&_iframe]:!w-full [&_iframe]:!rounded-xl transition-opacity duration-200 ${
            isGisReady && !isLoading ? 'opacity-100' : 'opacity-0 pointer-events-none absolute'
          }`}
        />

        {(!isGisReady || isLoading) && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              if (!isGisReady) {
                reportError('Google Sign-In is still loading or blocked by your browser.');
              }
            }}
            className="w-full flex items-center justify-center gap-3 rounded-xl border border-zinc-700/80 bg-[#121624] px-4 py-3 text-sm font-semibold text-zinc-100 shadow-sm transition-all hover:bg-[#181E32] hover:border-zinc-600 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Authenticating with Google…</span>
              </>
            ) : (
              <>
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.87c2.26-2.09 3.67-5.17 3.67-9.15z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.05c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.27v3.13C3.25 21.31 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.63H1.27C.46 8.24 0 10.06 0 12s.46 3.76 1.27 5.37l4-3.13z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.27 6.63l4 3.13c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>
                  {mode === 'signup' ? 'Sign up with Google' : 'Sign in with Google'}
                </span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Only show internal error box if parent did not supply onError */}
      {errorMessage && !onError && (
        <div className="mt-2 w-full rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
