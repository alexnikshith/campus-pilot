import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { GraduationCap, Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, Input, Card, CardContent, Modal } from '../components/ui';

export const LoginPage: React.FC = () => {
  const { login, demoLogin } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'student' | 'admin' | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [formErrors, setFormErrors] = useState<{ email?: string; password?: string }>({});

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    if (!email) {
      errors.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }
    if (!password) {
      errors.password = 'Password is required';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      await login({ email, password });
      toastSuccess('Signed in successfully! Welcome back.');
      navigate(from, { replace: true });
    } catch (err: any) {
      toastError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLaunch = async (demoRole: 'student' | 'admin') => {
    setDemoLoading(demoRole);
    setFormErrors({});
    try {
      await demoLogin(demoRole);
      toastSuccess(
        `Entered ${demoRole === 'admin' ? 'Admin' : 'Student'} Demo Preview (sample data only).`
      );
      navigate(demoRole === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err: any) {
      toastError(err?.message || 'Could not start demo preview right now.');
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden font-sans">
      {/* Clean flat matte background */}

      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10 text-center space-y-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-400 mb-2">
          <GraduationCap className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
          Campus<span className="text-brand-400">Pilot</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400">
          Sign in to your campus placement preparation & ecosystem portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10 px-4 sm:px-0">
        <Card className="border-slate-800/80 bg-slate-900/80 backdrop-blur-xl shadow-2xl">
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="College Email"
                type="email"
                placeholder="student@campus.edu"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: undefined }));
                }}
                error={formErrors.email}
                leftIcon={<Mail className="w-4 h-4" />}
                autoComplete="email"
              />

              <Input
                label="Password"
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (formErrors.password) setFormErrors((prev) => ({ ...prev, password: undefined }));
                }}
                error={formErrors.password}
                leftIcon={<Lock className="w-4 h-4" />}
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-slate-400 hover:text-brand-400 transition-colors underline-offset-2 hover:underline"
                >
                  Forgot credentials? Contact campus TPO.
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In
              </Button>
            </form>

            {/* Sandboxed Demo Preview Launch */}
            <div className="mt-6 pt-5 border-t border-slate-800 text-center space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Try Interactive Demo (Read-Only)
              </p>
              <div className="flex justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={demoLoading === 'student'}
                  disabled={demoLoading !== null || isLoading}
                  onClick={() => handleDemoLaunch('student')}
                >
                  Student Demo
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={demoLoading === 'admin'}
                  disabled={demoLoading !== null || isLoading}
                  onClick={() => handleDemoLaunch('admin')}
                >
                  Admin Demo
                </Button>
              </div>
              <p className="text-[10.5px] text-slate-400">
                Uses sample data only — real user details &amp; internal controls stay protected.
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-slate-400">
          New student on campus?{' '}
          <Link to="/register" className="font-semibold text-brand-400 hover:text-brand-300 transition-colors">
            Create an account
          </Link>
        </p>
      </div>

      <Modal
        isOpen={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        title="Password & Account Help"
        description="Institutional account recovery steps"
        footer={
          <div className="flex justify-end w-full">
            <Button variant="primary" size="sm" onClick={() => setShowForgotModal(false)}>
              Got it
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <p>
            For security, CampusPilot accounts are scoped to your campus directory. If you forgot your password, contact your campus <strong className="text-slate-100">Training & Placement Officer (TPO)</strong> or platform administrator with your registered college email.
          </p>
          <p>
            Once logged in, you can rotate your password anytime from <strong className="text-brand-400">Profile → Password</strong>.
          </p>
        </div>
      </Modal>
    </div>
  );
};
