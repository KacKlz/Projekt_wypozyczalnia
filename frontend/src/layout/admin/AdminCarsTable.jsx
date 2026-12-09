// Shared look of the small Edit / Remove buttons
const actionButton = '!px-[0.9rem] !py-[0.4rem] border rounded-md text-[0.85rem] font-semibold cursor-pointer transition-colors duration-200';

// Colors come from design tokens (styles/theme/tokens.css), so the table works in both themes.
// "/15", "/50" etc. = the token color with that much opacity.
function AdminCarsTable({ cars, onEdit, onRemove }) {
    if (cars.length === 0) {
        return <p className="!py-8 text-center text-fg-muted">No cars in the fleet yet.</p>;
    }

    return (
        <div className="overflow-x-auto bg-surface border border-line rounded-xl shadow-card">
            <table className="w-full border-collapse text-[0.9rem]">
                <thead>
                <tr className="border-b border-line/50 *:!px-4 *:!py-[0.85rem] *:text-left *:whitespace-nowrap *:text-[0.8rem] *:font-semibold *:uppercase *:tracking-[0.04em] *:text-fg-muted">
                    <th>Make</th>
                    <th>Model</th>
                    <th>Mileage</th>
                    <th>Daily rate</th>
                    <th>Doors</th>
                    <th>Fuel</th>
                    <th>Avg consumption</th>
                    <th>Status</th>
                    <th>Actions</th>
                </tr>
                </thead>

                <tbody>
                {cars.map((car) => (
                    <tr
                        key={car._id}
                        className="border-b border-line/50 last:border-b-0 hover:bg-overlay/50 *:!px-4 *:!py-[0.85rem] *:text-left *:whitespace-nowrap *:text-fg"
                    >
                        <td>{car.make}</td>
                        <td>{car.model}</td>
                        <td>{car.mileage} km</td>
                        <td>{car.daily_rate}</td>
                        <td>{car.doors}</td>
                        <td>{car.fuel_type}</td>
                        <td>{car.avg_fuel_consumption}</td>
                        <td>
                                <span
                                    className={`!px-[0.65rem] !py-1 rounded-full text-[0.8rem] font-semibold ${
                                        car.is_rented
                                            ? 'bg-warning/15 text-warning-fg'
                                            : 'bg-success/15 text-success-fg'
                                    }`}
                                >
                                    {car.is_rented ? 'Rented' : 'Available'}
                                </span>
                        </td>
                        <td>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    className={`${actionButton} bg-primary/15 border-primary text-link hover:bg-primary/30`}
                                    onClick={() => onEdit(car)}
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    className={`${actionButton} bg-danger/15 border-danger text-danger-fg hover:bg-danger/30`}
                                    onClick={() => onRemove(car)}
                                >
                                    Remove
                                </button>
                            </div>
                        </td>
                    </tr>
                ))}
                </tbody>
            </table>
        </div>
    );
}

export default AdminCarsTable;
