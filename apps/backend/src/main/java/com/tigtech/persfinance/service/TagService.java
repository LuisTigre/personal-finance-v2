package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.web.dto.CreateTagRequest;
import com.tigtech.persfinance.web.dto.TagResponse;
import com.tigtech.persfinance.web.dto.UpdateTagRequest;

import java.util.List;
import java.util.UUID;

public interface TagService {
    List<TagResponse> listTags(UUID environmentId, User user);
    TagResponse createTag(UUID environmentId, User user, CreateTagRequest request);
    TagResponse updateTag(UUID environmentId, String tagId, User user, UpdateTagRequest request);
    void deleteTag(UUID environmentId, String tagId, User user);
}
