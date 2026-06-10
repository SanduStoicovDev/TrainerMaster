export const metadata = { title: "Offline — TrainerMaster" };

/**
 * Fallback offline servito dal service worker. Stili inline di proposito:
 * questa pagina deve rendere bene anche quando i CSS hashati di build
 * non sono (più) in cache.
 */
export default function OfflinePage() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
        textAlign: "center",
        background: "#060709",
        color: "#eef1f6",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "24rem",
          borderRadius: "1.5rem",
          border: "1px solid rgb(238 241 246 / 0.08)",
          background: "rgb(238 241 246 / 0.04)",
          padding: "3rem 1.5rem",
        }}
      >
        <span style={{ fontSize: "3rem" }} aria-hidden>
          📡
        </span>
        <h1
          style={{
            marginTop: "1.25rem",
            fontSize: "1.25rem",
            fontWeight: 700,
          }}
        >
          Sei offline
        </h1>
        <p
          style={{
            marginTop: "0.75rem",
            fontSize: "0.875rem",
            lineHeight: 1.6,
            color: "#8b94a6",
          }}
        >
          Nessuna connessione. I tuoi dati sono al sicuro sul server: riapri
          l&apos;app appena torni online.
        </p>
        <a
          href="/dashboard"
          style={{
            marginTop: "2rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "3rem",
            borderRadius: "0.75rem",
            background: "linear-gradient(135deg, #e3ff7a, #c9f73a)",
            color: "#060709",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Riprova
        </a>
      </div>
    </main>
  );
}
