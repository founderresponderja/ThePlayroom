export default function AdminHomePage() {
  return (
    <main style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      background: '#0F0A0C',
      color: '#F7E9ED',
      padding: '32px',
      fontFamily: 'Max, system-ui, sans-serif'
    }}>
      <section style={{ textAlign: 'center', maxWidth: 760 }}>
        <p style={{ color: '#F0368F' }}>
          Admin dashboard
        </p>
        <h1 style={{ fontSize: '3rem', margin: '1rem 0' }}>Trust & Safety starter dashboard</h1>
        <p style={{ color: '#B39CA3' }}>
          Placeholder admin home screen for verification queues, reports, and moderation workflows.
        </p>
      </section>
    </main>
  );
}
