import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';
import { InlineNotice } from './components/ui/InlineNotice';
import { AdminProfiles } from './demo/AdminProfiles';
import { changeDemoProfile, createDemoProfiles, demoProfileIds } from './demo/profiles';
import type { DemoProfile, DemoRole } from './demo/profiles';
import { ActionForm } from './form/ActionForm';
import './demo/shell.css';

const sections = [
  { path: '/', title: 'Nueva actuación', icon: 'add', description: 'Prueba el formulario de registro con datos ficticios.' },
  { path: '/mis-registros', title: 'Mis registros', icon: 'records' },
  { path: '/dashboard', title: 'Dashboard', icon: 'chart', adminOnly: true },
  { path: '/administracion', title: 'Gestión de perfiles', icon: 'records', adminOnly: true },
] as const;

const roles = [
  { id: 'agent', title: 'ATD', icon: 'add', description: 'Prueba el formulario de actuaciones y visita Mis registros.' },
  { id: 'admin', title: 'Administrador', icon: 'records', description: 'Explora el Dashboard y gestiona perfiles ficticios, además de las secciones de ATD.' },
] as const;

type Section = (typeof sections)[number];

type ShellProps = {
  title: string;
  description?: string;
  path?: string;
  navigation?: readonly Section[];
  profile?: DemoProfile;
  onNavigate: (path: string) => void;
  onSwitch: () => void;
  children: ReactNode;
};

function AppShell({ title, description, path, navigation, profile, onNavigate, onSwitch, children }: ShellProps) {
  const previousView = useRef('');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${title} · Registro de actuaciones ATD`;
    const view = `${path ?? ''}/${profile?.id ?? ''}`;
    if (previousView.current && previousView.current !== view) {
      heading.current?.focus({ preventScroll: true });
    }
    previousView.current = view;
  }, [title, path, profile?.id]);

  function followLink(event: MouseEvent<HTMLAnchorElement>, destination: string) {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onNavigate(destination);
  }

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
        {navigation && (
          <nav aria-label="Secciones del registro">
            <ul className="navigation">
              {navigation.map((section) => (
                <li key={section.path}>
                  <a className="navigation-link" href={section.path}
                    aria-current={section.path === path ? 'page' : undefined}
                    onClick={(event) => followLink(event, section.path)}>
                    <Icon name={section.icon} />
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="sidebar-footer">
          {profile && (
            <div className="sidebar-session">
              <dl className="sidebar-profile" aria-label="Perfil de demostración">
                <div><dt>Perfil</dt><dd>{profile.role === 'admin' ? 'Administrador' : 'ATD'}</dd></div>
                <div><dt>Código ATD</dt><dd>{profile.atdCode}</dd></div>
                <div><dt>Oficina de empleo</dt><dd>{profile.employmentOffice}</dd></div>
              </dl>
              <button type="button" className="navigation-link sidebar-switch" onClick={onSwitch}>Cambiar de perfil</button>
            </div>
          )}
          <p className="sidebar-caption">Agentes de Transformación Digital</p>
        </div>
      </aside>

      <main className="workspace" id="contenido" tabIndex={-1}>
        <div className="workspace-content">
          <header className="page-heading">
            <h1 ref={heading} tabIndex={-1}>{title}</h1>
            {description && <p>{description}</p>}
          </header>
          <p className="form-mode demo-notice">
            <strong>Demostración pública</strong>
            <span>No introduzcas datos reales.</span>
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}

function RoleChooser({ onSelect }: { onSelect: (role: DemoRole) => void }) {
  return (
    <div className="role-choices">
      {roles.map(({ id, title, icon, description }) => (
        <article className="form-section role-choice" key={id}>
          <div className="role-icon"><Icon name={icon} /></div>
          <h2>{title}</h2>
          <p>{description}</p>
          <button type="button" className="form-button form-button--primary" onClick={() => onSelect(id)}>
            {id === 'agent' ? 'Acceder como ATD' : 'Acceder como administrador'}
          </button>
        </article>
      ))}
    </div>
  );
}

function SectionNotice({ title, description, icon }: {
  title: string; description: string; icon: ComponentProps<typeof Icon>['name'];
}) {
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

function readPath() {
  return window.location.pathname.replace(/\/$/, '') || '/';
}

export function App() {
  const [path, setPath] = useState(readPath);
  const [role, setRole] = useState<DemoRole | null>(null);
  const [profiles, setProfiles] = useState(createDemoProfiles);

  useEffect(() => {
    const onHistory = () => setPath(readPath());
    window.addEventListener('popstate', onHistory);
    return () => window.removeEventListener('popstate', onHistory);
  }, []);

  function navigate(destination: string) {
    if (readPath() !== destination) window.history.pushState(null, '', destination);
    setPath(destination);
    window.scrollTo(0, 0);
  }

  function select(nextRole: DemoRole | null) {
    setProfiles(createDemoProfiles());
    setRole(nextRole);
    navigate('/');
  }

  const shellActions = { onNavigate: navigate, onSwitch: () => select(null) };
  const profile = role && profiles.find(({ id }) => id === demoProfileIds[role]);

  if (!profile) {
    return (
      <AppShell title="Registro de actuaciones ATD" description="Elige un perfil ficticio para explorar la aplicación." {...shellActions}>
        <RoleChooser onSelect={select} />
      </AppShell>
    );
  }

  const navigation = sections.filter((section) => role === 'admin' || !('adminOnly' in section));
  const section = navigation.find((entry) => entry.path === path);

  return (
    <AppShell title={section?.title ?? 'Sección no disponible'}
      description={section && 'description' in section ? section.description : undefined}
      path={path} navigation={navigation} profile={profile} {...shellActions}>
      {!section && <InlineNotice title="Sección no disponible">Elige una sección del menú para continuar.</InlineNotice>}
      {section?.path === '/' && <ActionForm profile={profile} />}
      {section?.path === '/mis-registros' && (
        <SectionNotice title="Sin actuaciones registradas" description="El formulario de demostración valida las actuaciones sin crear un historial." icon="records" />
      )}
      {section?.path === '/dashboard' && (
        <SectionNotice title="Vista de Dashboard" description="Esta sección está reservada para la futura demostración de indicadores." icon="chart" />
      )}
      {section?.path === '/administracion' && (
        <AdminProfiles profiles={profiles} onChange={(id, changes) => {
          const result = changeDemoProfile(profiles, id, changes);
          if ('error' in result) return result.error;
          setProfiles(result.profiles);
        }} />
      )}
    </AppShell>
  );
}
