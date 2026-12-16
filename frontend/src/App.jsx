/** Assemble the application layout described in DESIGN.md. */
import Header from './components/layout/Header.jsx';
import Footer from './components/layout/Footer.jsx';
import DashboardPage from './pages/DashboardPage.jsx';

/** @returns {import('react').ReactElement} Todo++ header, main column, and footer. */
export default function App() {
  return (
    <>
      <Header />
      <main className="dashboard">
        <DashboardPage />
      </main>
      <Footer />
    </>
  );
}
