export function CopyText({ text = '' }: { text?: string }) {
  return <>{text.split(/(\[[^\]]+\]\((?:\/(?!\/)|https:\/\/|mailto:|#)[^)]*\))/g).map((part, index) => {
    const link = /^\[([^\]]+)\]\(((?:\/(?!\/)|https:\/\/|mailto:|#)[^)]*)\)$/.exec(part);
    return link ? <a key={index} href={link[2]}>{link[1]}</a> : part;
  })}</>;
}
