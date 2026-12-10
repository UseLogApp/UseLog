// Смайлик «;)» в виде рисунка: чуть наклонённая улыбка сделана намеренно.
export default function WinkSmile({ className = 'wink-smile' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 56 44" aria-hidden="true" focusable="false">
      <circle cx="10" cy="15" r="2" fill="currentColor" stroke="none" />
      <path d="M10 28.5q0 3.5-3 6.5" />
      <path d="M31 7c11 6 12.5 21 1.5 29" />
    </svg>
  )
}
