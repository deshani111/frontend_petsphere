"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./admin-select.module.css";

export default function AdminSelect({ value, options, onValueChange, name, disabled = false, ariaLabel, prefix, compact = false }) {
  const id = useId();
  const normalizedOptions = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  const selectedIndex = normalizedOptions.findIndex((option) => option.value === value);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(Math.max(0, selectedIndex));
  const selectRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listId = `admin-select-${id}`;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event) => {
      if (!selectRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "Tab") {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  const chooseOption = (option) => {
    onValueChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (event) => {
    if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) return;
    event.preventDefault();
    if (!open) {
      setActiveIndex(Math.max(0, selectedIndex));
      setOpen(true);
    }
  };

  const handleOptionKeyDown = (event, index) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index + direction + normalizedOptions.length) % normalizedOptions.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : normalizedOptions.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      chooseOption(normalizedOptions[index]);
    }
  };

  const selectedOption = normalizedOptions[selectedIndex];

  return (
    <div className={`${styles.select} ${compact ? styles.compact : ""}`} ref={selectRef}>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <button
        className={styles.trigger}
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => {
          if (!open) setActiveIndex(Math.max(0, selectedIndex));
          setOpen((isOpen) => !isOpen);
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <span className={styles.value}>{selectedOption?.label ?? "Select an option"}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div
        className={styles.menu}
        id={listId}
        role="listbox"
        aria-label={ariaLabel}
        aria-activedescendant={`${listId}-option-${activeIndex}`}
        hidden={!open}
      >
        {normalizedOptions.map((option, index) => (
          <div
            className={styles.option}
            id={`${listId}-option-${index}`}
            key={option.value}
            role="option"
            aria-selected={value === option.value}
            tabIndex={activeIndex === index ? 0 : -1}
            ref={(element) => { optionRefs.current[index] = element; }}
            onKeyDown={(event) => handleOptionKeyDown(event, index)}
            onClick={() => chooseOption(option)}
          >
            <span>{option.label}</span>
            {value === option.value && <Check size={14} aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}
