export default function SourceLink({ url }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-blue-800 hover:underline">
      {url}
    </a>
  )
}
