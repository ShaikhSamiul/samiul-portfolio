/** A sentence that "Ask this page" can find and mark. */
export default function Fact({ id, children }) {
  return <span data-fact={id} className="fact">{children}</span>;
}
