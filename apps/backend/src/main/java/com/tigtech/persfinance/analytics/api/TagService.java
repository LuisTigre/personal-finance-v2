package com.tigtech.persfinance.analytics.api;

import com.tigtech.persfinance.identity.domain.User;

import java.util.List;
import java.util.UUID;

public interface TagService {
    List<TagResponse> listTags(UUID environmentId, User user);
    TagResponse createTag(UUID environmentId, User user, CreateTagRequest request);
    TagResponse updateTag(UUID environmentId, String tagId, User user, UpdateTagRequest request);
    void deleteTag(UUID environmentId, String tagId, User user);
}
