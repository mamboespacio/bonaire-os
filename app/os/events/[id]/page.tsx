import OsEntry from '../../../../components/OsEntry';
export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
export default async function EventPage({ params }: Props) {
  const { id } = await params;
  return <OsEntry tab="Evento" eventId={id} />;
}
