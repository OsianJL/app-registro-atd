import { useEffect } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';
import { AdminProfiles } from './auth/AdminProfiles';
import { RegistrationPanel } from './auth/RegistrationPanel';
import { useSession } from './auth/useSession';
import { InlineNotice } from './components/ui/InlineNotice';
import type { Agent } from './domain/model';
import { ActionForm } from './form/ActionForm';
import './auth/session.css';

const sections = [
  {
    path: '/',
    title: 'Nueva actuación',
    icon: 'add',
    description: 'Registra las actuaciones de transformación digital que realizas.',
  },
  {
    path: '/mis-registros',
    title: 'Mis registros',
    icon: 'records',
    description: 'Consulta las actuaciones que hayas registrado.',
  },
  {
    path: '/dashboard',
    title: 'Dashboard',
    icon: 'chart',
    description: 'Explora el alcance de las actuaciones de transformación digital.',
  },
  {
    path: '/administracion',
    title: 'Gestión de perfiles',
    icon: 'records',
    description: 'Aprueba altas y gestiona los perfiles de los agentes.',
  },
] as const;

type Section = (typeof sections)[number];
type ProfileSummary = Pick<Agent, 'atdCode' | 'employmentOffice'>;

const agentSections = sections.filter(({ path }) => path === '/' || path === '/mis-registros');

const sessionNotices = {
  loading: {
    variant: 'info',
    title: 'Comprobando la sesión',
    description: 'Espera un momento mientras se comprueba el acceso.',
  },
  expired: {
    variant: 'warning',
    title: 'Sesión caducada',
    description: 'Vuelve a iniciar sesión con Cloudflare Access para continuar.',
  },
  denied: {
    variant: 'error',
    title: 'Acceso denegado',
    description: 'Tu cuenta no tiene acceso al registro. Contacta con la administración.',
  },
  error: {
    variant: 'error',
    title: 'No se pudo comprobar la sesión',
    description: 'Vuelve a intentarlo en unos instantes.',
  },
} as const;

type ShellProps = {
  title: string;
  path?: string;
  description?: string;
  navigation?: readonly Section[];
  profile?: ProfileSummary;
  logout?: boolean;
  children: ReactNode;
};

function AppShell({ title, path, description, navigation = [], profile, logout, children }: ShellProps) {
  useEffect(() => {
    document.title = `${title} · Registro de actuaciones ATD`;
  }, [title]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>

      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-mark"><Icon name="brand" /></span>
            <span>Registro de<br />actuaciones ATD</span>
          </div>
          <ThemeToggle />
        </div>

        {navigation.length > 0 && (
          <nav aria-label="Secciones del registro">
            <ul className="navigation">
              {navigation.map((section) => (
                <li key={section.path}>
                  <a
                    className="navigation-link"
                    href={section.path}
                    aria-current={section.path === path ? 'page' : undefined}
                  >
                    <Icon name={section.icon} />
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="sidebar-footer">
          {(profile || logout) && (
            <div className="sidebar-session">
              {profile && (
                <dl className="sidebar-profile" aria-label="Perfil del agente">
                  <div><dt>Código ATD</dt><dd>{profile.atdCode}</dd></div>
                  <div><dt>Oficina de empleo</dt><dd>{profile.employmentOffice}</dd></div>
                </dl>
              )}
              {logout && <a className="navigation-link sidebar-logout" href="/cdn-cgi/access/logout">Cerrar sesión</a>}
            </div>
          )}
          <p className="sidebar-caption">Agentes de Transformación Digital</p>
        </div>
      </aside>

      <main className="workspace" id="contenido" tabIndex={-1}>
        <div className="workspace-content">
          <header className="page-heading">
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

type NoticeProps = {
  title: string;
  description: string;
  icon?: ComponentProps<typeof Icon>['name'];
};

function SectionNotice({ title, description, icon = 'records' }: NoticeProps) {
  return (
    <section className="empty-state" aria-labelledby="estado-titulo">
      <div className="empty-state-content">
        <h2 id="estado-titulo">{title}</h2>
        <p>{description}</p>
      </div>
      <div className="empty-state-art" aria-hidden="true">
        <span className="empty-state-icon"><Icon name={icon} /></span>
      </div>
    </section>
  );
}

function SectionPlaceholder({ path }: { path: '/mis-registros' | '/dashboard' }) {
  return path === '/mis-registros' ? (
    <SectionNotice
      title="Aún no hay actuaciones registradas"
      description="Tus actuaciones aparecerán aquí cuando se habilite el historial."
    />
  ) : (
    <SectionNotice
      title="Panel de análisis en preparación"
      description="Aquí podrás consultar indicadores sobre las actuaciones registradas."
      icon="chart"
    />
  );
}

function DemoApp({ path }: { path: string }) {
  const navigation = sections.filter((section) => section.path !== '/administracion');
  const section = navigation.find((entry) => entry.path === path) ?? sections[0];
  const profile = {
    id: 'agente-demo',
    atdCode: 'ATD-DEMO',
    employmentOffice: 'Oficina de demostración',
  };

  return (
    <AppShell {...section} navigation={navigation}>
      {section.path === '/' ? <ActionForm profile={profile} /> : <SectionPlaceholder path={section.path} />}
    </AppShell>
  );
}

function ActiveApp({ profile, path, onExpired }: { profile: Agent; path: string; onExpired: () => void }) {
  const navigation: readonly Section[] = profile.role === 'admin' ? sections : agentSections;
  const section = sections.find((entry) => entry.path === path);

  if (!section || !navigation.includes(section)) {
    return (
      <AppShell title="Acceso al registro" navigation={navigation} profile={profile} logout>
        {section ? (
          <InlineNotice variant="error" title="Acceso denegado">Tu perfil no tiene permiso para acceder a esta sección.</InlineNotice>
        ) : (
          <InlineNotice title="Página no encontrada">Selecciona una sección del registro para continuar.</InlineNotice>
        )}
      </AppShell>
    );
  }

  return (
    <AppShell {...section} navigation={navigation} profile={profile} logout>
      {section.path === '/' && <ActionForm profile={profile} />}
      {(section.path === '/mis-registros' || section.path === '/dashboard') && <SectionPlaceholder path={section.path} />}
      {section.path === '/administracion' && <AdminProfiles profile={profile} onExpired={onExpired} />}
    </AppShell>
  );
}

function AccountApp({ path }: { path: string }) {
  const { state, refresh, expire } = useSession();

  if (state.status !== 'authenticated') {
    const notice = sessionNotices[state.status];
    const recoveryLink = state.status === 'expired' && (
      <a className="form-button form-button--primary session-link" href="/">Volver a iniciar sesión</a>
    );
    const retryButton = state.status === 'error' && (
      <button className="form-button" type="button" onClick={refresh}>Reintentar</button>
    );

    return (
      <AppShell title="Acceso al registro">
        <InlineNotice title={notice.title} variant={notice.variant} actions={recoveryLink || retryButton || undefined}>
          {notice.description}
        </InlineNotice>
      </AppShell>
    );
  }

  const { email, profile } = state.session;
  if (!profile) {
    return (
      <AppShell title="Completa tu perfil" logout>
        <RegistrationPanel email={email} onRegistered={refresh} onExpired={expire} />
      </AppShell>
    );
  }

  if (profile.status === 'active' && (profile.role === 'agent' || profile.role === 'admin')) {
    return <ActiveApp profile={profile} path={path} onExpired={expire} />;
  }

  return (
    <AppShell title="Acceso al registro" logout>
      {profile.status === 'pending' ? (
        <InlineNotice
          title="Perfil pendiente de aprobación"
          variant="warning"
          actions={<button className="form-button" type="button" onClick={refresh}>Comprobar el estado</button>}
        >
          La administración debe aprobar tu perfil antes de que puedas acceder al registro.
        </InlineNotice>
      ) : (
        <InlineNotice variant="error" title="Acceso denegado">
          Tu perfil está inactivo. Contacta con la administración para solicitar su activación.
        </InlineNotice>
      )}
    </AppShell>
  );
}

export function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  return import.meta.env.MODE === 'demostracion' ? <DemoApp path={path} /> : <AccountApp path={path} />;
}
