import { getSearchWords } from '../../utils/toolSearch';

interface HighlightedNameProps {
  name: string;
  query: string;
  markClassName: string;
}

// Marks the start of each word in the name that the query matches.
function HighlightedName({ name, query, markClassName }: HighlightedNameProps) {
  const words = getSearchWords(query)
    .filter((word) => word.length > 1)
    .sort((a, b) => b.length - a.length);

  return name.split(/([A-Za-z0-9]+)/).map((part, index) => {
    const match = words.find((word) => part.toLowerCase().startsWith(word));
    if (!match) return part;
    return (
      <span key={index}>
        <mark className={markClassName}>{part.slice(0, match.length)}</mark>
        {part.slice(match.length)}
      </span>
    );
  });
}

export default HighlightedName;
