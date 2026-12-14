import { history, brandCount } from "./groups";
import { locationOf, sum, blank } from "./model";
import { money, PartName } from "./home";
export function Purchases({ d, part }) {
  const logs = history(d, part);
  return (
    <div className="purchases">
      {logs.length ? (
        logs.map((l, i) => (
          <div key={i}>
            <span>
              {l.date} · {l.platform || "平台未填"}
              {l.brand !== part.brand ? " · " + l.brand : ""}
            </span>
            <span>
              {l.delta} 件 × ¥{l.price}　<b>{money(l.amount)}</b>
            </span>
          </div>
        ))
      ) : (
        <small>暂无采购流水</small>
      )}
    </div>
  );
}
export function Brands({ d, p, open }) {
  return (
    <>
      <div className="specTitle">
        <PartName p={p} />
        <b>{sum(p)} 件</b>
      </div>
      <p>
        {p.cat} · {p.info || "补充参数待填"} · {brandCount(p)} 个已知品牌
      </p>
      <div className="specTitle">
        <h3>品牌与采购记录</h3>
        <button
          className="link"
          onClick={() => {
            const { cat, name, pkg, spec, params } = p.members[0];
            open({
              mode: "add",
              p: { ...blank(cat), name, pkg, spec, params },
            });
          }}
        >
          添加同规格品牌
        </button>
      </div>
      {p.members.map((part) => (
        <div className="brandRow" key={part.id}>
          <div className="specTitle">
            <strong>{part.brand || "未填写品牌"}</strong>
            <b>{sum(part)} 件</b>
          </div>
          <p>
            {part.model} {part.code && " · " + part.code}
            <br />
            {locationOf(part)}
          </p>
          <Purchases d={d} part={part} />
          <div className="actions">
            <button onClick={() => open({ mode: "detail", p: part })}>
              型号详情
            </button>
            <button onClick={() => open({ mode: "edit", p: part })}>
              编辑
            </button>
            <button
              className="primary"
              onClick={() => open({ mode: "move", p: part })}
            >
              出入库
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
