import { useState } from 'react';
import { MarkAllRead, NotificationItem, useNotificationPage, useNotifications } from '../notifications';
import { Card, Empty, PageHead } from '../ui';

export default function Notifications() {
  const { unread } = useNotifications();
  const [page, setPage] = useState(0);
  const { data, error, retry } = useNotificationPage(page, 20);
  return (
    <>
      <PageHead title="Notifications" sub={unread ? `${unread} unread` : 'You have read everything'}><MarkAllRead /></PageHead>
      {error && <div className="al bad" role="alert"><div>{error}</div><button className="btn sm" onClick={retry}>Try again</button></div>}
      {data && <Card pad={false}>
        {data.items.length ? <div className="nt-list">{data.items.map(n => <NotificationItem key={n.id} n={n} />)}</div>
          : <Empty icon="bell" title="No notifications yet" body="You are told here when something needs you." />}
      </Card>}
      {!data && !error && <div className="loading">Loading notifications…</div>}
      {data?.totalPages > 1 && <div className="pager">
        <button className="btn sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
        <span className="sub sm">Page {page + 1} of {data.totalPages}</span>
        <button className="btn sm" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Older</button>
      </div>}
    </>
  );
}
