/** Assemble the application layout described in DESIGN.md. */
import Header from './components/layout/Header.jsx';
import Footer from './components/layout/Footer.jsx';
import DashboardPage from './pages/DashboardPage.jsx';

/** @returns {import('react').ReactElement} Todo++ initialization shell. */
export default function App() {
  return (
    <>
      <Header />
      <main className="mx-auto grid w-full max-w-4xl gap-5 px-6 py-10 sm:py-14">
        <DashboardPage />
      </main>
      <Footer />
    </>
  );
}
