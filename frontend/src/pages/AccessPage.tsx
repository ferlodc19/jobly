import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/apiClient';
import { authApi } from '../services/authApi';

type AccessMode = 'login' | 'register' | 'recover' | 'reset';

export function AccessPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [resetToken, setResetToken] = useState(() => searchParams.get('token') ?? '');
  const [mode, setMode] = useState<AccessMode>(() => searchParams.has('token') ? 'reset' : 'login');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, register, resetPassword } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (searchParams.has('token')) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  function changeMode(nextMode: AccessMode) {
    setMode(nextMode);
    setNotice('');
    if (nextMode !== 'reset') setResetToken('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setNotice('');
    setIsSubmitting(true);
    try {
      const email = String(formData.get('email') ?? '').trim().toLowerCase();
      if (mode === 'recover') {
        const result = await authApi.forgotPassword({ email });
        setNotice(result.message);
        return;
      }

      if ((mode === 'register' || mode === 'reset') && !String(formData.get(mode === 'reset' ? 'newPassword' : 'password') ?? '').trim()) {
        setNotice('La contrase\\u00f1a no puede contener únicamente espacios.');
        return;
      }

      if (mode === 'reset') {
        const newPassword = String(formData.get('newPassword') ?? '');
        const confirmPassword = String(formData.get('confirmPassword') ?? '');
        if (!resetToken) {
          setNotice('El enlace no es v\u00e1lido o ya venci\u00f3. Solicita uno nuevo.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setNotice('Las contrase\u00f1as no coinciden.');
          return;
        }
        await resetPassword({ token: resetToken, newPassword });
        setResetToken('');
        setMode('login');
        setNotice('Tu contrase\u00f1a se actualiz\u00f3. Inicia sesi\u00f3n con la nueva contrase\u00f1a.');
        return;
      }

      if (mode === 'register') {
        await register({
          name: String(formData.get('name') ?? ''),
          email,
          password: String(formData.get('password') ?? ''),
          legalConsent: formData.get('legal-consent') === 'on',
        });
      } else {
        await login({
          email,
          password: String(formData.get('password') ?? ''),
        });
      }
      const returnUrl = searchParams.get('returnUrl');
      navigate(returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/', { replace: true });
    } catch (error) {
      setNotice(error instanceof ApiError ? error.message : 'No se pudo completar la solicitud. Intenta de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const isRegistering = mode === 'register';
  const isRecovering = mode === 'recover';
  const isResetting = mode === 'reset';

  return (
    <main className="relative flex min-h-[calc(100vh-9rem)] flex-col items-center bg-field px-4 pb-10 pt-4 sm:justify-center sm:px-6 sm:py-10">
      <Link
        to="/"
        className="mb-4 inline-flex min-h-10 self-start items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700 sm:absolute sm:left-8 sm:top-7 sm:mb-0"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver al inicio
      </Link>

      <div className="w-full max-w-[440px]">
        <section className="rounded-xl border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">
            {isResetting ? 'Crea una nueva contrase\u00f1a' : isRecovering ? 'Recupera tu contrase\u00f1a' : isRegistering ? '\u00danete a Jobly' : 'Bienvenido de nuevo'}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {isResetting
              ? 'Elige una nueva contrase\u00f1a para tu cuenta.'
              : isRecovering
                ? 'Escribe el correo asociado a tu cuenta y te enviaremos instrucciones.'
                : isRegistering
                  ? 'Crea una cuenta para guardar empleos y seguir empresas.'
                  : 'Inicia sesi\u00f3n para continuar con tu b\u00fasqueda de empleo.'}
          </p>

          {!isRecovering && !isResetting && <div className="mt-6 grid grid-cols-2 rounded-lg bg-field p-1" role="group" aria-label="Tipo de acceso">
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

          <form
            className={`space-y-4 ${isRecovering || isResetting ? 'mt-4' : 'mt-3'}`}
            onSubmit={handleSubmit}
            aria-busy={isSubmitting}
          >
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

            {!isResetting && (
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
            )}

            {!isRecovering && <div>
              <label htmlFor="access-password" className="mb-1.5 block text-sm font-semibold text-ink">
                {isResetting ? 'Nueva contrase\u00f1a' : 'Contrase\u00f1a'}
              </label>
              <div className="relative">
                <input
                  id="access-password"
                  name={isResetting ? 'newPassword' : 'password'}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegistering || isResetting ? 'new-password' : 'current-password'}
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

            {isResetting && (
              <div>
                <label htmlFor="access-confirm-password" className="mb-1.5 block text-sm font-semibold text-ink">
                  {'Confirma la nueva contrase\u00f1a'}
                </label>
                <div className="relative">
                  <input
                    id="access-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    placeholder={'Repite la nueva contrase\u00f1a'}
                    className="h-11 w-full rounded-lg border border-line-strong px-3.5 pr-12 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={showConfirmPassword ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
                    className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-ink-3 hover:text-ink"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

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
              disabled={isSubmitting}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-black px-4 text-sm font-semibold text-white transition-colors hover:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting ? 'Procesando...' : isResetting ? 'Guardar nueva contrase\u00f1a' : isRecovering ? 'Enviar instrucciones' : isRegistering ? 'Crear cuenta' : 'Iniciar sesi\u00f3n'}
            </button>
          </form>

          {(isRecovering || isResetting) && (
            <button type="button" onClick={() => changeMode('login')} className="mt-3 inline-flex min-h-10 w-full items-center justify-center text-sm font-semibold text-green-700 hover:underline">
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

          {!isRecovering && !isResetting && <p className="mt-5 text-center text-xs leading-5 text-ink-3">¿Representas a una empresa y quieres publicar vacantes? <Link to="/para-empresas" className="font-semibold text-green-700 hover:underline">Ingresa al portal para empresas</Link></p>}

        </section>
      </div>
    </main>
  );
}
