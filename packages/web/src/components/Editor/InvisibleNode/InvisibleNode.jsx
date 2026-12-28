import { Handle, Position } from '@xyflow/react';
import { Box } from '@mui/material';

// This node is used for adding an edge with add node button after the last flow step node
function InvisibleNode() {
  return (
    <Box
      className="nodrag"
      sx={{
        maxWidth: 300,
        height: 80,
        width: '100vw',
        visibility: 'hidden',
      }}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      Invisible node
    </Box>
  );
}

export default InvisibleNode;
