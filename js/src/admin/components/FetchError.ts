import app from 'flarum/admin/app';
import Component from 'flarum/common/Component';
import Alert from 'flarum/common/components/Alert';
import humanTime from 'flarum/common/helpers/humanTime';

/**
 * Why the forum last failed to reach ESPN (extend.php → AdminPayload), so an
 * admin knows the visitors' browsers are fetching the scores instead. Nothing
 * at all once a fetch has gone through.
 */
export default class FetchError extends Component {
  view() {
    const error = (app.data as any).espnTickerError as { status: number | null; at: number } | null;
    if (!error) return null;

    const key = error.status === 403 ? 'refused' : error.status ? 'status' : 'unreachable';

    // Core's Alert, so a theme's own warning colors apply.
    return m('.Form-group', [
      m(Alert, { type: 'warning', dismissible: false, className: 'CfbTickerFetchError' }, [
        m(
          'strong',
          app.translator.trans('ernestdefoe-espn-cfb-ticker.admin.fetch_error.' + key, {
            status: error.status,
            ago: humanTime(new Date(error.at * 1000)),
          })
        ),
        ' ',
        app.translator.trans('ernestdefoe-espn-cfb-ticker.admin.fetch_error.fallback'),
      ]),
    ]);
  }
}
