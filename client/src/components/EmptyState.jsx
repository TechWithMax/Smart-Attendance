export default function EmptyState({
  title = "No records found",
  description = "",
}) {
  return (
    <div className="bg-white rounded-lg p-8 text-center shadow">
      <h3 className="text-lg font-semibold">
        {title}
      </h3>

      {description && (
        <p className="text-gray-500 mt-2">
          {description}
        </p>
      )}
    </div>
  );
}