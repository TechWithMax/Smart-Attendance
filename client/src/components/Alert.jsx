export default function Alert({
  type = "info",
  message,
  onClose,
}) {
  if (!message) return null;

  const colors = {
    success: "bg-green-100 border-green-500 text-green-700",
    error: "bg-red-100 border-red-500 text-red-700",
    warning: "bg-yellow-100 border-yellow-500 text-yellow-700",
    info: "bg-blue-100 border-blue-500 text-blue-700",
  };

  return (
    <div
      className={`border-l-4 p-4 mb-4 rounded ${colors[type]}`}
      role="alert"
    >
      <div className="flex justify-between items-center">
        <span>{message}</span>

        {onClose && (
          <button
            onClick={onClose}
            className="ml-4 font-bold text-lg"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}