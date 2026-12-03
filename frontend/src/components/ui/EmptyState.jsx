export default function EmptyState({ title, description, icon, action }) {
  return (
    <div className="storefront-state">
      {icon && <span aria-hidden="true">{icon}</span>}
      <h2 className="text-[2.4rem] font-semibold text-primary sm:text-[3rem]">
        {title}
      </h2>
      <p className="text-[1.6rem] text-foreground">{description}</p>
      {action}
    </div>
  );
}
