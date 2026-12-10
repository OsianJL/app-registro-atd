import { useEffect } from 'react';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';
import { ActionForm } from './form/ActionForm';

const sections = [
  {
    path: '/',
    title: 'Nueva actuación',
    icon: 'add',
    description: 'Registra las actuaciones de transformación digital que realizas.',
    emptyTitle: 'Registro de actuaciones',
    emptyDescription: 'El formulario estará disponible cuando se habilite el acceso de agentes.',
  },
  {
    path: '/mis-registros',
    title: 'Mis registros',
    icon: 'records',
    description: 'Consulta las actuaciones que hayas registrado.',
    emptyTitle: 'Aún no hay actuaciones registradas',
    emptyDescription: 'Tus actuaciones aparecerán aquí cuando se habilite el registro.',
  },
  {
    path: '/dashboard',
    title: 'Dashboard',
    icon: 'chart',
    description: 'Explora el alcance de las actuaciones de transformación digital.',
    emptyTitle: 'Panel de análisis en preparación',
    emptyDescription: 'Aquí podrás consultar indicadores sobre las actuaciones registradas.',
  },
] as const;

export function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const activeSection = sections.find((section) => section.path === path) ?? sections[0];

  useEffect(() => {
    document.title = `${activeSection.title} · Registro de actuaciones ATD`;
  }, [activeSection.title]);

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

        <nav aria-label="Secciones del registro">
          <ul className="navigation">
            {sections.map((section) => (
              <li key={section.path}>
                <a
                  className="navigation-link"
                  href={section.path}
                  aria-current={section === activeSection ? 'page' : undefined}
                >
                  <Icon name={section.icon} />
                  <span>{section.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="sidebar-caption">Agentes de Transformación Digital</p>
      </aside>

      <main className="workspace" id="contenido" tabIndex={-1}>
        <div className="workspace-content">
          <header className="page-heading">
            <h1>{activeSection.title}</h1>
            <p>{activeSection.description}</p>
          </header>

          {import.meta.env.MODE === 'demostracion' && activeSection.path === '/' ? (
            <ActionForm profile={{
              id: 'agente-demo',
              atdCode: 'ATD-DEMO',
              employmentOffice: 'Oficina de demostración',
            }} />
          ) : (
            <section className="empty-state" aria-labelledby="estado-titulo">
              <div className="empty-state-content">
                <h2 id="estado-titulo">{activeSection.emptyTitle}</h2>
                <p>{activeSection.emptyDescription}</p>
              </div>
              <div className="empty-state-art" aria-hidden="true">
                <span className="empty-state-icon"><Icon name={activeSection.icon} /></span>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
