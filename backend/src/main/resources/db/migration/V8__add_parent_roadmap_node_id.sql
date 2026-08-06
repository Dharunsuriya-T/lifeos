ALTER TABLE roadmaps ADD COLUMN parent_roadmap_node_id UUID REFERENCES roadmap_nodes(id) ON DELETE SET NULL;
