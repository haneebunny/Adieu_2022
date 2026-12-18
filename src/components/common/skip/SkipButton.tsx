export default function SkipButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-3 text-xs text-white/60 underline underline-offset-4">
      넘어가기
    </button>
  );
}
