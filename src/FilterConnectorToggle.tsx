'use client';

import { Combobox, UnstyledButton, useCombobox } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';

import { classNames } from './classNames.js';
import { parseFilterConnector, type FilterConnector } from './filterHelpers.js';

export interface FilterConnectorToggleProps {
  connector: FilterConnector;
  onChange: (connector: FilterConnector) => void;
}

const OPTIONS: FilterConnector[] = ['and', 'or'];

/** Changes the connector shared by all filter chips. */
export function FilterConnectorToggle({
  connector,
  onChange,
}: FilterConnectorToggleProps) {
  const combobox = useCombobox();

  return (
    <Combobox
      store={combobox}
      position="bottom-start"
      offset={4}
      width="max-content"
      onOptionSubmit={(value) => {
        onChange(parseFilterConnector(value));
        combobox.closeDropdown();
      }}
    >
      <Combobox.Target targetType="button" withExpandedAttribute>
        <UnstyledButton
          aria-label="Join filters with"
          className={classNames.filterConnector}
          onClick={() => combobox.toggleDropdown()}
        >
          {connector}
          <IconChevronDown size={11} stroke={2.5} />
        </UnstyledButton>
      </Combobox.Target>
      <Combobox.Dropdown className={classNames.filterConnectorMenu}>
        <Combobox.Options>
          {OPTIONS.map((option) => (
            <Combobox.Option
              key={option}
              value={option}
              active={option === connector}
            >
              {option}
            </Combobox.Option>
          ))}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
