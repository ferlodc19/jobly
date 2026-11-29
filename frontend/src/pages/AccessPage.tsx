import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';

type AccessMode = 'login' | 'register' | 'recover';

export function AccessPage() {
  const [mode, setMode] = useState<AccessMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState('');

  function changeMode(nextMode: AccessMode) {
    setMode(nextMode);
    setNotice('');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === 'recover') {
      setNotice('La recuperación de contraseña estará disponible cuando conectemos el servicio de cuentas.');
      return;
    }
    setNotice(
      mode === 'login'
        ? 'El inicio de sesión estará disponible cuando conectemos el servicio de cuentas.'
        : 'El registro estará disponible cuando conectemos el servicio de cuentas.'
    );
  }

  function handleGoogleAccess() {
    setNotice(
      mode === 'login'
        ? 'El inicio de sesión con Google estará disponible cuando conectemos el servicio de cuentas.'
        : 'El registro con Google estará disponible cuando conectemos el servicio de cuentas.'
    );
  }

  const isRegistering = mode === 'register';
  const isRecovering = mode === 'recover';

  return (
    <main className="relative flex min-h-[calc(100vh-9rem)] items-center justify-center bg-field px-4 py-10 sm:px-6">
      <Link
        to="/"
        className="absolute left-4 top-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700 sm:left-8 sm:top-7"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver al inicio
      </Link>

      <div className="w-full max-w-[440px]">
        <section className="rounded-xl border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">
            {isRecovering ? 'Recupera tu contrase\u00f1a' : isRegistering ? '\u00danete a Jobly' : 'Bienvenido de nuevo'}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {isRecovering
              ? 'Escribe el correo asociado a tu cuenta y te enviaremos instrucciones.'
              : isRegistering
                ? 'Crea una cuenta para guardar empleos y seguir empresas.'
                : 'Inicia sesi\u00f3n para continuar con tu b\u00fasqueda de empleo.'}
          </p>

          {!isRecovering && <div className="mt-6 grid grid-cols-2 rounded-lg bg-field p-1" role="group" aria-label="Tipo de acceso">
            <button
              type="button"
              aria-pressed={!isRegistering}
              onClick={() => changeMode('login')}
              className={`h-10 rounded-md text-sm font-semibold transition-colors ${
                !isRegistering ? 'bg-white text-ink shadow-xs' : 'text-ink-2 hover:text-ink'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              aria-pressed={isRegistering}
              onClick={() => changeMode('register')}
              className={`h-10 rounded-md text-sm font-semibold transition-colors ${
                isRegistering ? 'bg-white text-ink shadow-xs' : 'text-ink-2 hover:text-ink'
              }`}
            >
              Crear cuenta
            </button>
          </div>}

          {!isRecovering && <div className="mt-6">
            <button
              type="button"
              onClick={handleGoogleAccess}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-field focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.15 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.03 14.02A7.2 7.2 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.16l4.01-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.85 1.02 6.84l4.01 3.14c.98-2.94 3.73-5.23 6.97-5.23Z"
                />
              </svg>
              <span>Continuar con Google</span>
            </button>
          </div>}

          {!isRecovering && <div className="my-5 flex items-center gap-3 text-xs text-ink-3" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            <span>o</span>
            <span className="h-px flex-1 bg-line" />
          </div>}

          <form className="space-y-4" onSubmit={handleSubmit}>
            {isRegistering && (
              <div>
                <label htmlFor="access-name" className="mb-1.5 block text-sm font-semibold text-ink">
                  Nombre completo
                </label>
                <input
                  id="access-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  placeholder="Tu nombre"
                  className="h-11 w-full rounded-lg border border-line-strong px-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                />
              </div>
            )}

            <div>
              <label htmlFor="access-email" className="mb-1.5 block text-sm font-semibold text-ink">
                Correo electrónico
              </label>
              <input
                id="access-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="nombre@correo.com"
                className="h-11 w-full rounded-lg border border-line-strong px-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
              />
            </div>

            {!isRecovering && <div>
              <label htmlFor="access-password" className="mb-1.5 block text-sm font-semibold text-ink">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="access-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  required
                  minLength={8}
                  maxLength={128}
                  placeholder={isRegistering ? 'Al menos 8 caracteres' : 'Tu contraseña'}
                  className="h-11 w-full rounded-lg border border-line-strong px-3.5 pr-12 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-ink-3 hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {isRegistering && (
                <p className="mt-1.5 text-xs text-ink-3">Usa al menos 8 caracteres.</p>
              )}
            </div>}

            {mode === 'login' && (
              <div className="-mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => { setMode('recover'); setNotice(''); }}
                  className="min-h-10 text-sm font-semibold text-green-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                >
                  &#191;Olvidaste tu contrase&#241;a?
                </button>
              </div>
            )}

            {isRegistering && (
              <label className="flex items-start gap-2.5 text-xs leading-5 text-ink-2">
                <input type="checkbox" name="legal-consent" required className="mt-1 h-4 w-4 shrink-0 accent-green-700" />
                <span>
                  Acepto el{' '}
                  <Link to="/privacidad" className="font-semibold text-green-700 underline">Aviso de privacidad</Link>
                  {' '}y los{' '}
                  <Link to="/terminos" className="font-semibold text-green-700 underline">T&#233;rminos y condiciones</Link>.
                </span>
              </label>
            )}

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-black px-4 text-sm font-semibold text-white transition-colors hover:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
            >
              {isRecovering ? 'Enviar instrucciones' : isRegistering ? 'Crear cuenta' : 'Iniciar sesi\u00f3n'}
            </button>
          </form>

          {isRecovering && (
            <button type="button" onClick={() => { setMode('login'); setNotice(''); }} className="mt-3 inline-flex min-h-10 w-full items-center justify-center text-sm font-semibold text-green-700 hover:underline">
              Volver a iniciar sesi&#243;n
            </button>
          )}

          {notice && (
            <p
              className="mt-4 rounded-lg border border-line bg-field p-3 text-sm leading-5 text-ink-2"
              role="status"
              aria-live="polite"
            >
              {notice}
            </p>
          )}

          {!isRecovering && <p className="mt-5 border-t border-line pt-4 text-center text-xs leading-5 text-ink-3">
            El acceso y el registro todavía no están conectados a un servicio de cuentas.
          </p>}
        </section>
      </div>
    </main>
  );
}
