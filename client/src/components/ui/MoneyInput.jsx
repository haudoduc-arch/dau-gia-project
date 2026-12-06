/** Ô nhập VND có phân cách hàng nghìn; callback chỉ nhận chuỗi số nguyên không có dấu chấm. */
import { useEffect, useRef, useId } from "react";
import { money } from "../../shared/lib/format.js";

export function MoneyInput({
  value,
  onValueChange,
  min = "1",
  max = "100000000",
  step = "1",
  disabled = false,
  required = true,
  ...props
}) {
  const ref = useRef(null),
    descriptionId = useId();
  const display = String(value || "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  useEffect(() => {
    const valid =
      !value ||
      (/^\d+$/.test(value) &&
        BigInt(value) >= BigInt(min) &&
        BigInt(value) <= BigInt(max) &&
        (BigInt(value) - BigInt(min)) % BigInt(step) === 0n);
    ref.current?.setCustomValidity(
      valid
        ? ""
        : "Nhập số tiền từ " +
            money(min) +
            " đến " +
            money(max) +
            (step !== "1" ? ", theo bước " + money(step) : "") +
            ".",
    );
  }, [value, min, max, step]);
  /** Tách chuỗi số thô cho API và đặt lại con trỏ theo số chữ số đã nhập, tránh nhảy khi thêm dấu chấm. */
  function change(event) {
    const input = event.target;
    if (!/^[\d. ,\s]*$/.test(input.value)) return;
    const before = (
      input.value.slice(0, input.selectionStart ?? input.value.length).match(/\d/g) || []
    ).length;
    const raw = input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    if (raw.length > 15) return;
    onValueChange(raw);
    requestAnimationFrame(() => {
      if (document.activeElement !== input) return;
      let seen = 0,
        caret = 0;
      for (; caret < input.value.length; caret++) {
        if (/\d/.test(input.value[caret]) && ++seen === before) {
          caret++;
          break;
        }
      }
      if (!before) caret = 0;
      input.setSelectionRange(caret, caret);
    });
  }
  return (
    <div className="money-field">
      <div className="money-input-wrap">
        <input
          {...props}
          ref={ref}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          value={display}
          required={required}
          disabled={disabled}
          onChange={change}
          aria-describedby={descriptionId}
        />
        <span className="money-input-unit" aria-hidden="true">
          VND
        </span>
      </div>
      <small id={descriptionId} className="money-input-limit">
        Từ {money(min)} đến {money(max)}
      </small>
    </div>
  );
}
