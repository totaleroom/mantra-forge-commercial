import React from 'react';
import { C } from '../../data/configConstants';

export default function Spin({ size = 16, color = C.navy }) {
  return (
    <div 
      style={{
        width: size,
        height: size,
        border: `2px solid ${color}22`,
        borderTop: `2px solid ${color}`,
        borderRadius: '50%',
        animation: 'spin .65s linear infinite',
        flexShrink: 0
      }}
    />
  );
}
