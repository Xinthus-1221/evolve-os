export function AmbientBackground() {
  return (
    <>
      {/* Light mode: whisper-soft pastel atmosphere */}
      <div aria-hidden="true" className="eos-light-ambient" />

      {/* Dark mode: subtle blurred emerald, cyan & violet aurora */}
      <div aria-hidden="true" className="eos-aurora-layer">
        <div className="eos-aurora-blob eos-aurora-emerald" />
        <div className="eos-aurora-blob eos-aurora-cyan" />
        <div className="eos-aurora-blob eos-aurora-violet" />
      </div>
    </>
  );
}
