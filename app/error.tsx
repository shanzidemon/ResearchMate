"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <section className="panel empty" role="alert">
      <h1>The board couldn’t load</h1>
      <p>Check the connection to the board, then try again.</p>
      <button className="primary" onClick={retry}>
        Try again
      </button>
    </section>
  );
}
