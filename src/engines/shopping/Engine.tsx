import { english } from '@/i18n/language';
import { useEffect, useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { assetLabel } from '@/i18n';
import type { EngineProps } from '../types';
import { orderMatches } from './schema';
import type { ShoppingParams } from './schema';
import s from './Engine.module.css';

export function ShoppingEngine({
  params,
  api,
  onProgress,
  onComplete,
}: EngineProps<ShoppingParams>) {
  const [round, setRound] = useState(0);
  const [basket, setBasket] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);
  const [listHidden, setListHidden] = useState(false);
  const hints = useRef(0);
  const attempts = useRef(0),
    started = useRef(Date.now()),
    locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const order = params.orders[round]!;
  useEffect(
    () => onProgress(round / params.orders.length),
    [round, params.orders.length, onProgress],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  function checkout() {
    if (locked.current || (params.rememberList && !listHidden)) return;
    attempts.current++;
    if (!orderMatches(order, basket)) {
      setMessage((english ? "Compare the basket with the list." : 'Сравни кошницата със списъка.'));
      api.sfx('soften');
      return;
    }
    locked.current = true;
    setReady(true);
    setMessage((english ? "It's all right!" : 'Всичко е точно!'));
    api.sfx('correct');
    timer.current = setTimeout(() => {
      if (round + 1 === params.orders.length) {
        api.celebrate();
        onComplete({
          completed: true,
          durationMs: Date.now() - started.current,
          correct: params.orders.length,
          attempts: attempts.current,
          hintsUsed: hints.current,
        });
      } else {
        setRound(round + 1);
        setBasket([]);
        setReady(false);
        setListHidden(false);
        setMessage('');
        locked.current = false;
      }
    }, 1400);
  }
  return (
    <div className={s.shop} data-studying={params.rememberList && !listHidden}>
      <span className={s.eyebrow}>
        {english ? "THE SMALL MARKET ·" : "МАЛКИЯТ ПАЗАР ·"} {round + 1} / {params.orders.length}
      </span>
      <h2>{order.title}</h2>
      <p>
        {params.rememberList
          ? (english ? "Remember what you need and how much you need." : 'Запомни какво и колко ти трябва.')
          : (english ? "Put the items on the list in your basket." : 'Напълни кошницата по списъка.')}
      </p>
      {(!params.rememberList || !listHidden) && (
        <div className={s.list} aria-label={(english ? "Shopping list" : "Списък за пазаруване")}>
          {order.items.map((item) => (
            <div key={item.asset} className={s.listItem}>
              <Asset id={item.asset} size={48} />
              <strong>
                {item.count} × {assetLabel(item.asset)}
              </strong>
              <span aria-label={(english ? `${item.count} items` : `${item.count} броя`)}>
                {Array.from({ length: item.count }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            </div>
          ))}
        </div>
      )}
      {params.rememberList && (
        <button
          type="button"
          disabled={ready}
          onClick={() => {
            if (listHidden) hints.current++;
            setListHidden(!listHidden);
          }}
        >
          {listHidden ? (english ? "Show the list again" : 'Покажи списъка отново') : (english ? "I got it. Hide the list." : 'Запомних — скрий списъка')}
        </button>
      )}
      <div className={s.shelf} role="group" aria-label={(english ? "Products on the market" : "Продукти на пазара")}>
        {params.shelf.map((asset) => (
          <button
            key={asset}
            type="button"
            aria-label={(english ? `Add ${assetLabel(asset)}` : `Добави ${assetLabel(asset)}`)}
            disabled={ready || (params.rememberList && !listHidden) || basket.length >= 18}
            onClick={() => {
              setBasket((items) => [...items, asset]);
              api.sfx('pick');
            }}
          >
            <Asset id={asset} size={60} />
            <span>{assetLabel(asset)}</span>
          </button>
        ))}
      </div>
      <div className={s.basket} data-ready={ready} role="group" aria-label={(english ? "Your basket." : "Твоята кошница")}>
        {basket.length === 0 ? (
          <span>{english ? "Your basket is here." : "Твоята кошница е тук"}</span>
        ) : (
          [...new Set(basket)].map((asset) => (
            <button
              type="button"
              key={asset}
              disabled={ready}
              aria-label={(english ? `Return ${assetLabel(asset)}` : `Върни ${assetLabel(asset)}`)}
              onClick={() => {
                setBasket((items) => {
                  const index = items.indexOf(asset);
                  return items.filter((_, i) => i !== index);
                });
                api.sfx('tap');
              }}
            >
              <Asset id={asset} size={42} />
              <span aria-hidden="true">× {basket.filter((item) => item === asset).length}</span>
            </button>
          ))
        )}
      </div>
      <p className={s.message} role="status">
        {message || (english ? "Touch a product to get it back." : 'Докосни продукт, за да го върнеш.')}
      </p>
      <button
        className={s.checkout}
        type="button"
        disabled={ready || !basket.length || (params.rememberList && !listHidden)}
        onClick={checkout}
      >
        {ready ? (english ? "The basket is ready" : '✓ Кошницата е готова') : (english ? "Check the basket." : 'Провери кошницата')}
      </button>
    </div>
  );
}
