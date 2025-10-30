const HomePage = () => {
  return (
    <main style={{ padding: '3rem', fontFamily: 'Inter, sans-serif' }}>
      <h1>Welcome to Monolith Notes</h1>
      <p>
        This web client will mirror the desktop experience by using the File System Access API and
        IndexedDB fallback to stay local-first.
      </p>
      <p>The full implementation is under construction inside the shared packages.</p>
    </main>
  );
};

export default HomePage;
