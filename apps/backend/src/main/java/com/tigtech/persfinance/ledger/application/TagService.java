package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.api.TagResponse;
import com.tigtech.persfinance.ledger.api.UpdateTagRequest;
import com.tigtech.persfinance.ledger.api.CreateTagRequest;

import com.tigtech.persfinance.identity.domain.User;

import java.util.List;
import java.util.UUID;

public interface TagService {
    List<TagResponse> listTags(UUID environmentId, User user);
    TagResponse createTag(UUID environmentId, User user, CreateTagRequest request);
    TagResponse updateTag(UUID environmentId, String tagId, User user, UpdateTagRequest request);
    void deleteTag(UUID environmentId, String tagId, User user);
}
