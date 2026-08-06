import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import Dashboard from './Dashboard';
import { ShieldCheck, Mail, Lock, User, Rocket } from 'lucide-react';
import './App.css';

// Validaciones simples reutilizables
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function App() {
  const [session, setSession] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  const [view, setView] = useState('login'); // 'login' | 'register'

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) cargarPerfil(session.user.id);
      else setCargandoSesion(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) cargarPerfil(session.user.id);
      else {
        setPerfil(null);
        setCargandoSesion(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // El rol se lee SIEMPRE de la tabla `perfiles` (protegida con RLS),
  // nunca de session.user.user_metadata, que el propio usuario podría editar.
  const cargarPerfil = async (userId) => {
    const { data, error } = await supabase
      .from('perfiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('No se pudo cargar el perfil:', error.message);
    }
    setPerfil(data || null);
    setCargandoSesion(false);
  };

  const validarCampos = () => {
    if (!EMAIL_REGEX.test(email)) {
      setErrorMsg('Ingresa un correo electrónico válido.');
      return false;
    }
    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return false;
    }
    if (view === 'register' && nombre.trim().length < 3) {
      setErrorMsg('Ingresa tu nombre completo (mínimo 3 caracteres).');
      return false;
    }
    return true;
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    if (!validarCampos()) return;

    setLoading(true);

    if (view === 'register') {
      // El rol NO se manda desde aquí: siempre lo asigna el trigger de la
      // base de datos como 'basico'. Un admin promueve usuarios después
      // desde el panel "Usuarios".
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nombre } },
      });

      if (error) {
        setErrorMsg(traducirError(error.message));
      } else {
        setOkMsg('Registro exitoso. Ya puedes iniciar sesión.');
        setView('login');
        setPassword('');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMsg('Credenciales incorrectas o usuario no registrado.');
      }
    }

    setLoading(false);
  };

  const traducirError = (msg) => {
    if (msg.includes('already registered')) return 'Ese correo ya está registrado.';
    if (msg.includes('Password')) return 'La contraseña no cumple los requisitos mínimos.';
    return msg;
  };

  const changeView = (newView) => {
    setView(newView);
    setErrorMsg('');
    setOkMsg('');
    setPassword('');
  };

  // --- Pantalla de carga mientras se resuelve la sesión / el perfil ---
  if (session && cargandoSesion) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Cargando Sistema Innova…</p>
      </div>
    );
  }

  // --- Pantalla de login / registro ---
  if (!session || !perfil) {
    return (
      <div className="login-wrapper">
        <div className="login-grid-bg" />
        <div className="login-box">
          <div className="login-brand">
            <span className="login-brand-icon"><Rocket size={22} /></span>
            <span>INNOVA</span>
          </div>
          <h2>{view === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
          <p className="login-subtitle">
            {view === 'login' ? 'Accede al sistema de gestión' : 'Se crea como usuario básico'}
          </p>

          <form onSubmit={handleAuth} className="login-form">
            {view === 'register' && (
              <div className="input-group">
                <label><User size={14} /> Nombre completo</label>
                <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
              </div>
            )}
            <div className="input-group">
              <label><Mail size={14} /> Correo electrónico</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="input-group">
              <label><Lock size={14} /> Contraseña</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </div>

            {errorMsg && <p className="error-msg">{errorMsg}</p>}
            {okMsg && <p className="ok-msg">{okMsg}</p>}

            <button type="submit" disabled={loading} className="btn-login">
              {loading ? 'Procesando…' : view === 'register' ? 'Crear cuenta' : 'Ingresar al sistema'}
            </button>
          </form>

          <p className="login-toggle" onClick={() => changeView(view === 'login' ? 'register' : 'login')}>
            {view === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
          </p>

          <div className="login-footnote">
            <ShieldCheck size={13} /> Los permisos de administrador se otorgan desde el panel de Usuarios.
          </div>
        </div>
      </div>
    );
  }

  return <Dashboard perfil={perfil} onSalir={() => supabase.auth.signOut()} />;
}

export default App;
